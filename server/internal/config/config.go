package config

import (
	"fmt"
	"os"
	"strings"
)

// Config 保存 API 服务的运行配置；默认值只面向本地开发，生产环境必须通过环境变量显式覆盖。
type Config struct {
	Environment        string
	Addr               string
	DatabaseURL        string
	AllowedOrigins     []string
	AutoMigrate        bool
	AutoSeed           bool
	SecureCookies      bool
	TrustProxyHeaders  bool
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
		Environment:        env("APP_ENV", "development"),
		Addr:               listenAddr(),
		DatabaseURL:        env("DATABASE_URL", "postgres://localhost:5432/personal_website_dev?sslmode=disable"),
		AllowedOrigins:     splitCSV(env("APP_ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:4173,https://dbexy.me")),
		AutoMigrate:        boolEnv("APP_AUTO_MIGRATE", true),
		AutoSeed:           boolEnv("APP_AUTO_SEED", true),
		SecureCookies:      boolEnv("APP_SECURE_COOKIES", false),
		TrustProxyHeaders:  boolEnv("APP_TRUST_PROXY_HEADERS", false),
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

// ValidateServe 在服务启动前检查会导致弱安全姿态的配置。
// production 必须显式满足 HTTPS 浏览器边界；不满足就 fail-fast，而不是上线后再发现 Cookie 没带 Secure。
func (c Config) ValidateServe() error {
	envName := strings.ToLower(strings.TrimSpace(c.Environment))
	switch envName {
	case "development", "dev", "test":
		return nil
	case "production", "prod":
		// 继续下面的生产安全检查。
	default:
		return fmt.Errorf("unknown APP_ENV %q: expected development, test or production", c.Environment)
	}
	problems := []string{}
	if !c.SecureCookies {
		problems = append(problems, "APP_SECURE_COOKIES must be true")
	}
	for _, origin := range c.AllowedOrigins {
		if !strings.HasPrefix(strings.ToLower(origin), "https://") {
			problems = append(problems, fmt.Sprintf("APP_ALLOWED_ORIGINS contains non-HTTPS origin %q", origin))
		}
	}
	if !strings.HasPrefix(strings.ToLower(c.MediaPublicBaseURL), "https://") {
		problems = append(problems, "MEDIA_PUBLIC_BASE_URL must use HTTPS")
	}
	if len(problems) > 0 {
		return fmt.Errorf("invalid production configuration: %s", strings.Join(problems, "; "))
	}
	return nil
}

// listenAddr 优先使用显式 APP_ADDR；托管平台（Railway/Fly 等）只注入 PORT 时自动监听 :PORT。
func listenAddr() string {
	if addr := strings.TrimSpace(os.Getenv("APP_ADDR")); addr != "" {
		return addr
	}
	if port := strings.TrimSpace(os.Getenv("PORT")); port != "" {
		return ":" + port
	}
	return ":8080"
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
