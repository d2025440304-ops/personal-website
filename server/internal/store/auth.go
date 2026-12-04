package store

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

type AdminUser struct {
	ID           string    `json:"id"`
	Username     string    `json:"username"`
	PasswordHash string    `json:"-"`
	CreatedAt    time.Time `json:"createdAt"`
	UpdatedAt    time.Time `json:"updatedAt"`
}

type AdminSession struct {
	ID         string     `json:"id"`
	UserID     string     `json:"userId"`
	TokenHash  string     `json:"-"`
	CSRFToken  string     `json:"-"`
	CreatedAt  time.Time  `json:"createdAt"`
	ExpiresAt  time.Time  `json:"expiresAt"`
	LastSeenAt time.Time  `json:"lastSeenAt"`
	RevokedAt  *time.Time `json:"revokedAt,omitempty"`
}

func (s *ContentStore) UpsertAdminUser(ctx context.Context, id, username, passwordHash string) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin upsert admin user: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var userID string
	if err := tx.QueryRow(ctx, `
		INSERT INTO admin_users (id, username, password_hash)
		VALUES ($1, $2, $3)
		ON CONFLICT (username) DO UPDATE
		SET password_hash = EXCLUDED.password_hash, updated_at = now()
		RETURNING id
	`, id, username, passwordHash).Scan(&userID); err != nil {
		return fmt.Errorf("upsert admin user %s: %w", username, err)
	}
	// 密码重置必须让旧会话失效；否则泄露过的 Cookie 在改密后仍可继续使用。
	if _, err := tx.Exec(ctx, `
		UPDATE admin_sessions
		SET revoked_at = now()
		WHERE user_id = $1 AND revoked_at IS NULL
	`, userID); err != nil {
		return fmt.Errorf("revoke admin sessions for %s: %w", username, err)
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit upsert admin user %s: %w", username, err)
	}
	return nil
}

func (s *ContentStore) AdminUserByID(ctx context.Context, id string) (AdminUser, error) {
	var user AdminUser
	err := s.pool.QueryRow(ctx, `
		SELECT id, username, password_hash, created_at, updated_at
		FROM admin_users
		WHERE id = $1
	`, id).Scan(&user.ID, &user.Username, &user.PasswordHash, &user.CreatedAt, &user.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return user, ErrNotFound
	}
	if err != nil {
		return user, fmt.Errorf("query admin user id %s: %w", id, err)
	}
	return user, nil
}

func (s *ContentStore) AdminUserByUsername(ctx context.Context, username string) (AdminUser, error) {
	var user AdminUser
	err := s.pool.QueryRow(ctx, `
		SELECT id, username, password_hash, created_at, updated_at
		FROM admin_users
		WHERE username = $1
	`, username).Scan(&user.ID, &user.Username, &user.PasswordHash, &user.CreatedAt, &user.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return user, ErrNotFound
	}
	if err != nil {
		return user, fmt.Errorf("query admin user %s: %w", username, err)
	}
	return user, nil
}

func (s *ContentStore) CreateAdminSession(ctx context.Context, session AdminSession) error {
	_, err := s.pool.Exec(ctx, `
		INSERT INTO admin_sessions (id, user_id, token_hash, csrf_token, expires_at)
		VALUES ($1, $2, $3, $4, $5)
	`, session.ID, session.UserID, session.TokenHash, session.CSRFToken, session.ExpiresAt)
	if err != nil {
		return fmt.Errorf("create admin session: %w", err)
	}
	return nil
}

func (s *ContentStore) AdminSessionByTokenHash(ctx context.Context, tokenHash string) (AdminSession, error) {
	var session AdminSession
	err := s.pool.QueryRow(ctx, `
		UPDATE admin_sessions
		SET last_seen_at = now()
		WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()
		RETURNING id, user_id, token_hash, csrf_token, created_at, expires_at, last_seen_at, revoked_at
	`, tokenHash).Scan(
		&session.ID,
		&session.UserID,
		&session.TokenHash,
		&session.CSRFToken,
		&session.CreatedAt,
		&session.ExpiresAt,
		&session.LastSeenAt,
		&session.RevokedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return session, ErrNotFound
	}
	if err != nil {
		return session, fmt.Errorf("query admin session: %w", err)
	}
	return session, nil
}

func (s *ContentStore) RevokeAdminSession(ctx context.Context, tokenHash string) error {
	_, err := s.pool.Exec(ctx, `
		UPDATE admin_sessions
		SET revoked_at = now()
		WHERE token_hash = $1 AND revoked_at IS NULL
	`, tokenHash)
	if err != nil {
		return fmt.Errorf("revoke admin session: %w", err)
	}
	return nil
}
