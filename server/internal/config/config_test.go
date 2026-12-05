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

func TestListenAddrPrefersAppAddrThenPlatformPort(t *testing.T) {
	t.Setenv("APP_ADDR", "")
	t.Setenv("PORT", "")
	if got := Load().Addr; got != ":8080" {
		t.Fatalf("default addr: got %q", got)
	}
	t.Setenv("PORT", "3000")
	if got := Load().Addr; got != ":3000" {
		t.Fatalf("platform PORT should be used, got %q", got)
	}
	t.Setenv("APP_ADDR", "127.0.0.1:9000")
	if got := Load().Addr; got != "127.0.0.1:9000" {
		t.Fatalf("explicit APP_ADDR must win over PORT, got %q", got)
	}
}

func TestTrustProxyHeadersDefaultsOff(t *testing.T) {
	t.Setenv("APP_TRUST_PROXY_HEADERS", "")
	if Load().TrustProxyHeaders {
		t.Fatal("proxy headers must not be trusted unless explicitly enabled")
	}
	t.Setenv("APP_TRUST_PROXY_HEADERS", "true")
	if !Load().TrustProxyHeaders {
		t.Fatal("APP_TRUST_PROXY_HEADERS=true should enable proxy header trust")
	}
}

func TestValidateServeDoesNotRejectDevelopmentDefaults(t *testing.T) {
	cfg := Load()
	if err := cfg.ValidateServe(); err != nil {
		t.Fatalf("development config should not be rejected: %v", err)
	}
}
