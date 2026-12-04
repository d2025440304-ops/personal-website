package config

import (
	"os"
	"strings"
)

// Config 保存 API 服务的运行配置；默认值只面向本地开发，生产环境必须通过环境变量显式覆盖。
type Config struct {
	Addr               string
	DatabaseURL        string
	AllowedOrigins     []string
	AutoMigrate        bool
	AutoSeed           bool
	SecureCookies      bool
	ShutdownSeconds    int
	MediaBackend       string
	MediaLocalDir      string
	MediaPublicBaseURL string
	S3Endpoint         string
	S3Region           string
	S3Bucket           string
	S3AccessKeyID      string
	S3SecretAccessKey  string
}

// Load 从环境变量读取配置；保持零值可猜，避免本地开发先写一堆配置文件。
func Load() Config {
	return Config{
		Addr:               env("APP_ADDR", ":8080"),
		DatabaseURL:        env("DATABASE_URL", "postgres://localhost:5432/personal_website_dev?sslmode=disable"),
		AllowedOrigins:     splitCSV(env("APP_ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:4173,https://dbexy.me")),
		AutoMigrate:        boolEnv("APP_AUTO_MIGRATE", true),
		AutoSeed:           boolEnv("APP_AUTO_SEED", true),
		SecureCookies:      boolEnv("APP_SECURE_COOKIES", false),
		ShutdownSeconds:    10,
		MediaBackend:       env("MEDIA_BACKEND", "local"),
		MediaLocalDir:      env("MEDIA_LOCAL_DIR", "./data/media"),
		MediaPublicBaseURL: env("MEDIA_PUBLIC_BASE_URL", "http://localhost:8080/media"),
		S3Endpoint:         env("S3_ENDPOINT", ""),
		S3Region:           env("S3_REGION", "auto"),
		S3Bucket:           env("S3_BUCKET", ""),
		S3AccessKeyID:      env("S3_ACCESS_KEY_ID", ""),
		S3SecretAccessKey:  env("S3_SECRET_ACCESS_KEY", ""),
	}
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func splitCSV(value string) []string {
	parts := strings.Split(value, ",")
	out := make([]string, 0, len(parts))
	for _, part := range parts {
		part = strings.TrimSpace(part)
		if part != "" {
			out = append(out, part)
		}
	}
	return out
}

func boolEnv(key string, fallback bool) bool {
	value := strings.ToLower(strings.TrimSpace(os.Getenv(key)))
	switch value {
	case "1", "true", "yes", "on":
		return true
	case "0", "false", "no", "off":
		return false
	default:
		return fallback
	}
}
