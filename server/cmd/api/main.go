package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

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
	case "serve":
		return serve(ctx, cfg, pool, logger)
	default:
		return fmt.Errorf("unknown command %q: expected serve, migrate or seed", command)
	}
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
	api := httpapi.NewServer(contentStore, logger, cfg.AllowedOrigins)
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
