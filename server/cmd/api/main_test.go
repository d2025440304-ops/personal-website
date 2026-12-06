package main

import (
	"context"
	"io"
	"log/slog"
	"os"
	"strings"
	"testing"
)

// TestCreateAdminRejectsUnusableInput 覆盖建号命令在非交互环境下的输入校验。
//
// 这条命令是"没有管理员就进不了后台"的唯一入口，同时 CI 与部署脚本都是非交互执行：
// 参数拼错时必须直接报错退出，而不是落一个空用户名或空密码的管理员账号上去。
func TestCreateAdminRejectsUnusableInput(t *testing.T) {
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))

	t.Run("非交互且缺用户名时给出明确的配置提示", func(t *testing.T) {
		t.Setenv("ADMIN_USERNAME", "")
		t.Setenv("ADMIN_PASSWORD", "a-long-enough-password")
		originalArgs := os.Args
		os.Args = []string{"api", "create-admin"}
		t.Cleanup(func() { os.Args = originalArgs })

		err := createAdmin(context.Background(), nil, logger)
		if err == nil || !strings.Contains(err.Error(), "ADMIN_USERNAME is required") {
			t.Fatalf("expected ADMIN_USERNAME requirement, got %v", err)
		}
	})

	t.Run("用户名含空白会被拒绝", func(t *testing.T) {
		t.Setenv("ADMIN_USERNAME", "bad name")
		t.Setenv("ADMIN_PASSWORD", "a-long-enough-password")

		err := createAdmin(context.Background(), nil, logger)
		if err == nil || !strings.Contains(err.Error(), "without whitespace") {
			t.Fatalf("expected whitespace rejection, got %v", err)
		}
	})

	t.Run("超过 80 字符的用户名会被拒绝", func(t *testing.T) {
		t.Setenv("ADMIN_USERNAME", strings.Repeat("a", 81))
		t.Setenv("ADMIN_PASSWORD", "a-long-enough-password")

		err := createAdmin(context.Background(), nil, logger)
		if err == nil || !strings.Contains(err.Error(), "1-80 characters") {
			t.Fatalf("expected length rejection, got %v", err)
		}
	})

	t.Run("用户名来自 argv 时仍要求密码来自环境", func(t *testing.T) {
		t.Setenv("ADMIN_USERNAME", "")
		t.Setenv("ADMIN_PASSWORD", "")
		originalArgs := os.Args
		os.Args = []string{"api", "create-admin", "cli_admin"}
		t.Cleanup(func() { os.Args = originalArgs })

		// 命令行给出了用户名（避免进入交互读终端），但非交互模式下没有密码必须报错，
		// 不能退化成空密码哈希。
		err := createAdmin(context.Background(), nil, logger)
		if err == nil || !strings.Contains(err.Error(), "ADMIN_PASSWORD is required") {
			t.Fatalf("expected ADMIN_PASSWORD requirement, got %v", err)
		}
	})

	t.Run("过短的密码在建号阶段就被拒绝", func(t *testing.T) {
		t.Setenv("ADMIN_USERNAME", "short_password_admin")
		t.Setenv("ADMIN_PASSWORD", "too-short")

		err := createAdmin(context.Background(), nil, logger)
		if err == nil || !strings.Contains(err.Error(), "at least 12") {
			t.Fatalf("expected password length rejection, got %v", err)
		}
	})
}
