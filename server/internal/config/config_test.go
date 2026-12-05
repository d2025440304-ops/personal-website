package config

import (
	"strings"
	"testing"
)

func validProductionConfig() Config {
	return Config{
		Environment:        "production",
		SecureCookies:      true,
		AllowedOrigins:     []string{"https://dbexy.me"},
		MediaPublicBaseURL: "https://media.dbexy.me",
	}
}

func TestValidateServeAllowsSecureProductionConfig(t *testing.T) {
	if err := validProductionConfig().ValidateServe(); err != nil {
		t.Fatalf("secure production config should pass: %v", err)
	}
}

func TestValidateServeRejectsInsecureProductionConfig(t *testing.T) {
	for _, test := range []struct {
		name    string
		mutate  func(*Config)
		message string
	}{
		{
			name:    "insecure cookies",
			mutate:  func(c *Config) { c.SecureCookies = false },
			message: "APP_SECURE_COOKIES",
		},
		{
			name:    "http origin",
			mutate:  func(c *Config) { c.AllowedOrigins = append(c.AllowedOrigins, "http://localhost:5173") },
			message: "non-HTTPS origin",
		},
		{
			name:    "http media url",
			mutate:  func(c *Config) { c.MediaPublicBaseURL = "http://localhost:8080/media" },
			message: "MEDIA_PUBLIC_BASE_URL",
		},
	} {
		t.Run(test.name, func(t *testing.T) {
			cfg := validProductionConfig()
			test.mutate(&cfg)
			err := cfg.ValidateServe()
			if err == nil || !strings.Contains(err.Error(), test.message) {
				t.Fatalf("expected error containing %q, got %v", test.message, err)
			}
		})
	}
}

func TestValidateServeRejectsUnknownEnvironment(t *testing.T) {
	cfg := validProductionConfig()
	cfg.Environment = "prodution"
	err := cfg.ValidateServe()
	if err == nil || !strings.Contains(err.Error(), "unknown APP_ENV") {
		t.Fatalf("typo in APP_ENV must fail fast, got %v", err)
	}
}

func TestValidateServeDoesNotRejectDevelopmentDefaults(t *testing.T) {
	cfg := Load()
	if err := cfg.ValidateServe(); err != nil {
		t.Fatalf("development config should not be rejected: %v", err)
	}
}
