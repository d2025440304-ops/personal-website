package contentvalidate

import (
	"errors"
	"fmt"
	"net/url"
	"strings"
)

const maxURLFieldLength = 2048

// validateLinkValue 只放行 https 绝对地址与站内根相对路径。
// 这些字段最终直接进公开页面的 <a href> / <img src>：一旦放行 javascript:、data:、file:，
// CMS 就变成面向所有访客的存储型 XSS 入口，而且只能靠前端再兜一层。
func validateLinkValue(raw string) error {
	if strings.HasPrefix(raw, "/") {
		if strings.HasPrefix(raw, "//") {
			return errors.New("must not be protocol-relative")
		}
		if strings.Contains(raw, "..") {
			return errors.New("must not contain parent path segments")
		}
		return nil
	}
	parsed, err := url.Parse(raw)
	if err != nil {
		return errors.New("must be a valid absolute URL")
	}
	if parsed.Host == "" {
		return errors.New("must include a host")
	}
	if parsed.User != nil {
		return errors.New("must not embed credentials")
	}
	switch strings.ToLower(parsed.Scheme) {
	case "https":
		return nil
	case "http":
		// 本地开发的媒体地址是 http://localhost；生产环境的 HTTPS 边界由 config.ValidateServe 强制。
		host := parsed.Hostname()
		if host == "localhost" || host == "127.0.0.1" || host == "::1" {
			return nil
		}
		return errors.New("must use https")
	default:
		return errors.New("must use https")
	}
}

func urlField(obj object, key string, required bool) error {
	value, exists := obj[key]
	if !exists || value == nil {
		if required {
			return fmt.Errorf("field %s is required", key)
		}
		return nil
	}
	text, ok := value.(string)
	if !ok {
		return fmt.Errorf("field %s must be a string", key)
	}
	trimmed := strings.TrimSpace(text)
	if trimmed == "" {
		if required {
			return fmt.Errorf("field %s must be a non-empty URL", key)
		}
		return nil
	}
	if len(trimmed) > maxURLFieldLength {
		return fmt.Errorf("field %s must be at most %d characters", key, maxURLFieldLength)
	}
	// 空白和反斜杠在浏览器里会被折叠/改写成路径分隔符，是绕过 scheme 检查的常见手法。
	if strings.ContainsAny(trimmed, " \t\r\n\\") {
		return fmt.Errorf("field %s must not contain whitespace or backslashes", key)
	}
	if err := validateLinkValue(trimmed); err != nil {
		return fmt.Errorf("field %s %w", key, err)
	}
	return nil
}

func optionalURLField(obj object, key string) error {
	return urlField(obj, key, false)
}

func requiredURLField(obj object, key string) error {
	return urlField(obj, key, true)
}

// optionalEmailField 限制邮箱形状：这个值会拼进 mailto:，允许 ?、#、换行等于让 CMS 追加任意邮件头。
func optionalEmailField(obj object, key string) error {
	value, exists := obj[key]
	if !exists || value == nil {
		return nil
	}
	text, ok := value.(string)
	if !ok {
		return fmt.Errorf("field %s must be a string", key)
	}
	trimmed := strings.TrimSpace(text)
	if trimmed == "" {
		return nil
	}
	if len(trimmed) > 254 {
		return fmt.Errorf("field %s must be at most 254 characters", key)
	}
	if strings.ContainsAny(trimmed, " \t\r\n<>\"'`?#&") {
		return fmt.Errorf("field %s contains characters that are not allowed in an email address", key)
	}
	local, domain, found := strings.Cut(trimmed, "@")
	if !found || local == "" || domain == "" || !strings.Contains(domain, ".") || strings.Contains(domain, "@") {
		return fmt.Errorf("field %s must be an email address", key)
	}
	return nil
}
