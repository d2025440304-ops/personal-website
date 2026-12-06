package auth

import (
	"encoding/base64"
	"strings"
	"testing"
)

// TestRandomTokenProducesDistinctURLSafeTokens 断言 token 的两个不可见前提：
// 能安全放进 Cookie/URL（无 padding、无 +/），且不会重复。
// 一旦熵源退化成可预测序列或编码改成 StdEncoding，会话 token 就会在传输层被截断或可枚举。
func TestRandomTokenProducesDistinctURLSafeTokens(t *testing.T) {
	const byteLen = 32
	seen := make(map[string]bool, 100)
	for i := 0; i < 100; i++ {
		token, err := RandomToken(byteLen)
		if err != nil {
			t.Fatalf("generate token: %v", err)
		}
		if strings.ContainsAny(token, "+/=") {
			t.Fatalf("token must be raw url-safe base64 without padding, got %q", token)
		}
		if want := base64.RawURLEncoding.EncodedLen(byteLen); len(token) != want {
			t.Fatalf("expected %d characters for %d random bytes, got %d", want, byteLen, len(token))
		}
		decoded, err := base64.RawURLEncoding.DecodeString(token)
		if err != nil || len(decoded) != byteLen {
			t.Fatalf("token %q did not decode back to %d bytes: len=%d err=%v", token, byteLen, len(decoded), err)
		}
		if seen[token] {
			t.Fatalf("token %q repeated within 100 draws", token)
		}
		seen[token] = true
	}
}

// TestRandomTokenWithZeroLengthIsEmpty 记录当前的真实行为：0 字节请求不会报错，而是返回空 token。
// 这条断言的价值在于把"长度由调用方负责"这个隐含契约固定下来；
// 若以后有人给 RandomToken 加长度下限，这里会立刻失败，提醒同步检查所有调用点。
func TestRandomTokenWithZeroLengthIsEmpty(t *testing.T) {
	token, err := RandomToken(0)
	if err != nil {
		t.Fatalf("zero-length token should not error today, got %v", err)
	}
	if token != "" {
		t.Fatalf("zero-length request should yield an empty token, got %q", token)
	}
}

// TestTokenHashIsStableSHA256 用已知向量固定入库格式。
// token_hash 是数据库唯一键；一旦哈希算法或编码变化，所有已签发的会话都会瞬间失效，
// 所以这里必须钉住 sha256 十六进制，而不是"某种稳定哈希"。
func TestTokenHashIsStableSHA256(t *testing.T) {
	cases := []struct{ token, want string }{
		{token: "", want: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"},
		{token: "abc", want: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"},
		{token: "session-token-for-tests", want: "9721efa07fba1841e4997f54037180a595e5785aa6b535bd1bc0929e4f0c1f39"},
	}
	for _, tc := range cases {
		got := TokenHash(tc.token)
		if len(got) != 64 || strings.ToLower(got) != got {
			t.Fatalf("token hash must be 64 lowercase hex characters, got %q", got)
		}
		if got != tc.want {
			t.Fatalf("TokenHash(%q) = %q, want %q", tc.token, got, tc.want)
		}
	}

	if TokenHash("abc") == TokenHash("abd") {
		t.Fatal("different tokens must not share a hash")
	}
	if TokenHash(TokenHash("abc")) == TokenHash("abc") {
		t.Fatal("hashing an already hashed token must not be a fixed point")
	}
}
