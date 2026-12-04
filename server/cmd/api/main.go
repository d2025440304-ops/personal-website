package main

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"golang.org/x/term"

	"github.com/d2025440304-ops/personal-website/server/internal/auth"
	"github.com/d2025440304-ops/personal-website/server/internal/config"
	"github.com/d2025440304-ops/personal-website/server/internal/httpapi"
	"github.com/d2025440304-ops/personal-website/server/internal/store"
	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	if err := run(logger); err != nil {
		logger.Error("api exited", "error", err)
		os.Exit(1)
	}
}

func run(logger *slog.Logger) error {
	cfg := config.Load()
	command := "serve"
	if len(os.Args) > 1 {
		command = os.Args[1]
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	pool, err := store.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()

	switch command {
	case "migrate":
		return store.Migrate(ctx, pool)
	case "seed":
		if err := store.Migrate(ctx, pool); err != nil {
			return err
		}
		inserted, err := store.SeedIfEmpty(ctx, pool)
		if err != nil {
			return err
		}
		logger.Info("content seed finished", "inserted", inserted)
		return nil
	case "create-admin":
		if err := store.Migrate(ctx, pool); err != nil {
			return err
		}
		return createAdmin(ctx, store.NewContentStore(pool), logger)
	case "serve":
		return serve(ctx, cfg, pool, logger)
	default:
		return fmt.Errorf("unknown command %q: expected serve, migrate, seed or create-admin", command)
	}
}

// createAdmin 创建或重置唯一管理员账号。
// 优先读 ADMIN_USERNAME / ADMIN_PASSWORD；缺失时在终端交互输入，避免密码进入 shell history。
func createAdmin(ctx context.Context, contentStore *store.ContentStore, logger *slog.Logger) error {
	reader := bufio.NewReader(os.Stdin)
	username := strings.TrimSpace(os.Getenv("ADMIN_USERNAME"))
	if username == "" && len(os.Args) > 2 {
		username = strings.TrimSpace(os.Args[2])
	}
	if username == "" {
		if !term.IsTerminal(int(os.Stdin.Fd())) {
			return fmt.Errorf("ADMIN_USERNAME is required in non-interactive mode")
		}
		fmt.Print("Admin username: ")
		value, err := reader.ReadString('\n')
		if err != nil {
			return fmt.Errorf("read admin username: %w", err)
		}
		username = strings.TrimSpace(value)
	}
	if username == "" || len(username) > 80 || strings.ContainsAny(username, " \t\r\n") {
		return fmt.Errorf("admin username must be 1-80 characters without whitespace")
	}

	password := os.Getenv("ADMIN_PASSWORD")
	if password == "" {
		if !term.IsTerminal(int(os.Stdin.Fd())) {
			return fmt.Errorf("ADMIN_PASSWORD is required in non-interactive mode")
		}
		fmt.Print("Admin password (hidden, at least 12 chars): ")
		passwordBytes, err := term.ReadPassword(int(os.Stdin.Fd()))
		fmt.Println()
		if err != nil {
			return fmt.Errorf("read admin password: %w", err)
		}
		password = string(passwordBytes)
	}

	passwordHash, err := auth.HashPassword(password)
	if err != nil {
		return err
	}
	userToken, err := auth.RandomToken(8)
	if err != nil {
		return err
	}
	if err := contentStore.UpsertAdminUser(ctx, "admin_"+userToken, username, passwordHash); err != nil {
		return err
	}
	logger.Info("admin user created or password reset", "username", username)
	return nil
}

func serve(ctx context.Context, cfg config.Config, pool *pgxpool.Pool, logger *slog.Logger) error {
	if cfg.AutoMigrate {
		if err := store.Migrate(ctx, pool); err != nil {
			return fmt.Errorf("auto migrate: %w", err)
		}
	}
	if cfg.AutoSeed {
		inserted, err := store.SeedIfEmpty(ctx, pool)
		if err != nil {
			return fmt.Errorf("auto seed: %w", err)
		}
		if inserted > 0 {
			logger.Info("content seed inserted", "items", inserted)
		}
	}

	contentStore := store.NewContentStore(pool)
	api := httpapi.NewServer(contentStore, logger, cfg.AllowedOrigins, cfg.SecureCookies)
	server := &http.Server{
		Addr:              cfg.Addr,
		Handler:           api.Handler(),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      10 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() {
		logger.Info("api listening", "addr", cfg.Addr)
		errCh <- server.ListenAndServe()
	}()

	select {
	case <-ctx.Done():
		shutdownCtx, cancel := context.WithTimeout(context.Background(), time.Duration(cfg.ShutdownSeconds)*time.Second)
		defer cancel()
		if err := server.Shutdown(shutdownCtx); err != nil {
			return fmt.Errorf("shutdown http server: %w", err)
		}
		return nil
	case err := <-errCh:
		if errors.Is(err, http.ErrServerClosed) {
			return nil
		}
		return err
	}
}
