package auth

import (
	"encoding/base64"
	"fmt"
	"strings"
	"testing"

	"golang.org/x/crypto/argon2"
)

// encodedHash 按 VerifyPassword 期望的 PHC 字符串格式拼装任意参数。
// 独立于 HashPassword 拼装是有意为之：测试要能构造"参数合法边界内/外"的哈希，
// 而不是只能验证 HashPassword 自己产出的那一种。
func encodedHash(algorithm, version string, memory, iterations, parallelism uint32, salt, key []byte) string {
	return fmt.Sprintf("$%s$%s$m=%d,t=%d,p=%d$%s$%s",
		algorithm, version, memory, iterations, parallelism,
		base64.RawStdEncoding.EncodeToString(salt),
		base64.RawStdEncoding.EncodeToString(key),
	)
}

// TestVerifyPasswordHonoursInRangeParameters 保证哈希里自带的强度参数会被真正使用，
// 而不是写死当前默认值。改强度（例如以后把内存从 64 MiB 调到 96 MiB）必须只影响新哈希，
// 老哈希仍要能验通，否则一次参数调整会让全部管理员无法登录。
func TestVerifyPasswordHonoursInRangeParameters(t *testing.T) {
	const password = "correct horse battery staple"
	salt := []byte("0123456789abcdef")

	for _, tc := range []struct {
		name                         string
		memory, iterations, parallel uint32
	}{
		{name: "minimum allowed", memory: 8 * 1024, iterations: 1, parallel: 1},
		{name: "current defaults", memory: 64 * 1024, iterations: 3, parallel: 2},
		// 上界逐个维度验：三维同时取满（m=256MiB,t=10,p=8）在 -race 下要跑一分多钟，
		// 而"上界包含在内"这件事每个维度单独取满就能证明。
		{name: "memory ceiling", memory: 256 * 1024, iterations: 1, parallel: 1},
		{name: "iteration ceiling", memory: 8 * 1024, iterations: 10, parallel: 1},
		{name: "parallelism ceiling", memory: 8 * 1024, iterations: 1, parallel: 8},
	} {
		t.Run(tc.name, func(t *testing.T) {
			key := argon2.IDKey([]byte(password), salt, tc.iterations, tc.memory, uint8(tc.parallel), 32)
			encoded := encodedHash("argon2id", "v=19", tc.memory, tc.iterations, tc.parallel, salt, key)
			if !VerifyPassword(encoded, password) {
				t.Fatalf("hash with m=%d,t=%d,p=%d should verify", tc.memory, tc.iterations, tc.parallel)
			}
			if VerifyPassword(encoded, password+"!") {
				t.Fatalf("hash with m=%d,t=%d,p=%d accepted a wrong password", tc.memory, tc.iterations, tc.parallel)
			}
		})
	}
}

// TestVerifyPasswordRejectsOutOfRangeParameters 覆盖防资源耗尽的上界。
// 数据库里的哈希理论上可被写坏或被伪造；如果不校验参数就交给 argon2，
// 一个 m=1048576 的哈希能让单个登录请求吃掉 1 GiB 内存，等于把登录接口变成内存炸弹。
// 这些用例必须在进入 argon2 之前就返回，所以用远超上界的值也不会真的分配内存。
func TestVerifyPasswordRejectsOutOfRangeParameters(t *testing.T) {
	const password = "correct horse battery staple"
	salt := []byte("0123456789abcdef")
	key := argon2.IDKey([]byte(password), salt, 1, 8*1024, 1, 32)

	for _, tc := range []struct {
		name        string
		memory      uint32
		iterations  uint32
		parallelism uint32
	}{
		{name: "memory below floor", memory: 4 * 1024, iterations: 1, parallelism: 1},
		{name: "memory above ceiling", memory: 1 << 20, iterations: 1, parallelism: 1},
		{name: "zero iterations", memory: 8 * 1024, iterations: 0, parallelism: 1},
		{name: "too many iterations", memory: 8 * 1024, iterations: 11, parallelism: 1},
		{name: "zero parallelism", memory: 8 * 1024, iterations: 1, parallelism: 0},
		{name: "too much parallelism", memory: 8 * 1024, iterations: 1, parallelism: 9},
	} {
		t.Run(tc.name, func(t *testing.T) {
			encoded := encodedHash("argon2id", "v=19", tc.memory, tc.iterations, tc.parallelism, salt, key)
			if VerifyPassword(encoded, password) {
				t.Fatalf("params m=%d,t=%d,p=%d must be rejected before hashing",
					tc.memory, tc.iterations, tc.parallelism)
			}
		})
	}
}

// TestVerifyPasswordRejectsMalformedEncodings 逐段破坏 PHC 字符串。
// 每一条都是"半个字节写错"的真实故障形态（手工改库、迁移截断、复制粘贴丢字符），
// 必须一律返回 false 而不是 panic —— 登录路径上的 panic 会变成 500 并泄漏堆栈。
func TestVerifyPasswordRejectsMalformedEncodings(t *testing.T) {
	const password = "correct horse battery staple"
	salt := []byte("0123456789abcdef")
	key := argon2.IDKey([]byte(password), salt, 1, 8*1024, 1, 32)
	valid := encodedHash("argon2id", "v=19", 8*1024, 1, 1, salt, key)

	shortSalt := encodedHash("argon2id", "v=19", 8*1024, 1, 1, []byte("abcd"), key)
	longSalt := encodedHash("argon2id", "v=19", 8*1024, 1, 1, make([]byte, 65), key)
	shortKey := encodedHash("argon2id", "v=19", 8*1024, 1, 1, salt, key[:8])
	longKey := encodedHash("argon2id", "v=19", 8*1024, 1, 1, salt, make([]byte, 65))

	cases := map[string]string{
		"empty":               "",
		"not a hash":          "plain-text-password",
		"too few segments":    "$argon2id$v=19$m=8192,t=1,p=1$" + base64.RawStdEncoding.EncodeToString(salt),
		"too many segments":   valid + "$extra",
		"wrong algorithm":     strings.Replace(valid, "argon2id", "argon2i", 1),
		"wrong version":       strings.Replace(valid, "v=19", "v=16", 1),
		"two params":          "$argon2id$v=19$m=8192,t=1$" + base64.RawStdEncoding.EncodeToString(salt) + "$" + base64.RawStdEncoding.EncodeToString(key),
		"params out of order": "$argon2id$v=19$t=1,m=8192,p=1$" + base64.RawStdEncoding.EncodeToString(salt) + "$" + base64.RawStdEncoding.EncodeToString(key),
		"non numeric memory":  "$argon2id$v=19$m=abc,t=1,p=1$" + base64.RawStdEncoding.EncodeToString(salt) + "$" + base64.RawStdEncoding.EncodeToString(key),
		"negative iterations": "$argon2id$v=19$m=8192,t=-1,p=1$" + base64.RawStdEncoding.EncodeToString(salt) + "$" + base64.RawStdEncoding.EncodeToString(key),
		"salt too short":      shortSalt,
		"salt too long":       longSalt,
		"key too short":       shortKey,
		"key too long":        longKey,
		"invalid base64 salt": "$argon2id$v=19$m=8192,t=1,p=1$!!!!$" + base64.RawStdEncoding.EncodeToString(key),
		"padded base64 salt":  "$argon2id$v=19$m=8192,t=1,p=1$MDEyMzQ1Njc4OWFiY2RlZg==$" + base64.RawStdEncoding.EncodeToString(key),
		"empty salt and key":  "$argon2id$v=19$m=8192,t=1,p=1$$",
	}

	for name, encoded := range cases {
		t.Run(name, func(t *testing.T) {
			defer func() {
				if recovered := recover(); recovered != nil {
					t.Fatalf("malformed hash %q must not panic, got %v", encoded, recovered)
				}
			}()
			if VerifyPassword(encoded, password) {
				t.Fatalf("malformed hash %q verified unexpectedly", encoded)
			}
		})
	}

	// 反向确认：上面那套拼装器本身是对的，否则"全部返回 false"可能只是因为构造全错。
	if !VerifyPassword(valid, password) {
		t.Fatal("valid hash built by the test helper should verify; later assertions would be meaningless")
	}
}

// TestHashPasswordLengthUsesBytes 固定"最短 12"是按字节而非按字符计算的既有语义。
// 4 个汉字正好 12 字节，因此会被接受；这不是安全缺陷，但调用方若用"字符数"做前端提示会与后端不一致，
// 所以用测试把这个边界写清楚，避免以后有人按字符数改判断而后台静默拒绝中文密码。
func TestHashPasswordLengthUsesBytes(t *testing.T) {
	if _, err := HashPassword(strings.Repeat("a", 11)); err == nil {
		t.Fatal("11 bytes must be rejected")
	}
	hash, err := HashPassword(strings.Repeat("a", 12))
	if err != nil {
		t.Fatalf("12 bytes must be accepted: %v", err)
	}
	if !strings.HasPrefix(hash, "$argon2id$v=19$") {
		t.Fatalf("hash must use the argon2id PHC format, got %q", hash)
	}

	const fourChineseCharacters = "密码密码" // 12 bytes, 4 characters
	if _, err := HashPassword(fourChineseCharacters); err != nil {
		t.Fatalf("12-byte non-ASCII password must be accepted, got %v", err)
	}
}

// TestHashPasswordSaltsEveryCall 保证同一个密码两次哈希结果不同，
// 否则两个用同一密码的管理员会在库里留下相同哈希，泄露"他们密码一样"且让彩虹表更有效。
func TestHashPasswordSaltsEveryCall(t *testing.T) {
	const password = "correct horse battery staple"
	first, err := HashPassword(password)
	if err != nil {
		t.Fatalf("first hash: %v", err)
	}
	second, err := HashPassword(password)
	if err != nil {
		t.Fatalf("second hash: %v", err)
	}
	if first == second {
		t.Fatal("hashing the same password twice must produce different salts and hashes")
	}
	if !VerifyPassword(first, password) || !VerifyPassword(second, password) {
		t.Fatal("both salted hashes must still verify")
	}
}
