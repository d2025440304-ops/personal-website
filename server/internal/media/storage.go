package media

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

var objectKeyPattern = regexp.MustCompile(`^images/[a-f0-9]{64}\.webp$`)

// ObjectKeyForHash 使用内容哈希作为 key：同一处理结果天然去重，且 URL 可以安全长缓存。
func ObjectKeyForHash(hash string) string {
	return "images/" + hash + ".webp"
}

func validObjectKey(key string) bool {
	return objectKeyPattern.MatchString(key)
}

// ObjectStore 只暴露媒体服务需要的最小对象存储能力。
type ObjectStore interface {
	Put(ctx context.Context, key string, body []byte, contentType string) error
	Delete(ctx context.Context, key string) error
	PublicURL(key string) string
}

func joinPublicURL(base, key string) string {
	return strings.TrimRight(base, "/") + "/" + key
}

// LocalObjectStore 是开发环境对象存储：写入本地目录，再由 API 的 /media/ 路由公开。
type LocalObjectStore struct {
	root          string
	publicBaseURL string
}

func NewLocalObjectStore(root, publicBaseURL string) (*LocalObjectStore, error) {
	if strings.TrimSpace(root) == "" {
		return nil, errors.New("local media root is required")
	}
	if strings.TrimSpace(publicBaseURL) == "" {
		return nil, errors.New("local media public base url is required")
	}
	if err := os.MkdirAll(root, 0o755); err != nil {
		return nil, fmt.Errorf("create local media root: %w", err)
	}
	return &LocalObjectStore{root: root, publicBaseURL: publicBaseURL}, nil
}

func (s *LocalObjectStore) Root() string {
	return s.root
}

func (s *LocalObjectStore) pathForKey(key string) (string, error) {
	if !validObjectKey(key) {
		return "", fmt.Errorf("invalid media object key")
	}
	return filepath.Join(s.root, filepath.FromSlash(key)), nil
}

func (s *LocalObjectStore) Put(_ context.Context, key string, body []byte, _ string) error {
	path, err := s.pathForKey(key)
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return fmt.Errorf("create media directory: %w", err)
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), ".upload-*")
	if err != nil {
		return fmt.Errorf("create temp media file: %w", err)
	}
	tmpName := tmp.Name()
	defer func() { _ = os.Remove(tmpName) }()
	if _, err := tmp.Write(body); err != nil {
		_ = tmp.Close()
		return fmt.Errorf("write media file: %w", err)
	}
	if err := tmp.Close(); err != nil {
		return fmt.Errorf("close media file: %w", err)
	}
	if err := os.Rename(tmpName, path); err != nil {
		return fmt.Errorf("commit media file: %w", err)
	}
	return nil
}

func (s *LocalObjectStore) Delete(_ context.Context, key string) error {
	path, err := s.pathForKey(key)
	if err != nil {
		return err
	}
	if err := os.Remove(path); err != nil && !errors.Is(err, os.ErrNotExist) {
		return fmt.Errorf("delete media file: %w", err)
	}
	return nil
}

func (s *LocalObjectStore) PublicURL(key string) string {
	return joinPublicURL(s.publicBaseURL, key)
}

type s3API interface {
	PutObject(ctx context.Context, params *s3.PutObjectInput, optFns ...func(*s3.Options)) (*s3.PutObjectOutput, error)
	DeleteObject(ctx context.Context, params *s3.DeleteObjectInput, optFns ...func(*s3.Options)) (*s3.DeleteObjectOutput, error)
}

// S3ObjectStore 适配 AWS S3 和 R2 这类 S3 兼容对象存储。
type S3ObjectStore struct {
	client        s3API
	bucket        string
	publicBaseURL string
}

type S3Config struct {
	Endpoint        string
	Region          string
	Bucket          string
	AccessKeyID     string
	SecretAccessKey string
	PublicBaseURL   string
}

func NewS3ObjectStore(cfg S3Config) (*S3ObjectStore, error) {
	missing := []string{}
	for name, value := range map[string]string{
		"S3_REGION":             cfg.Region,
		"S3_BUCKET":             cfg.Bucket,
		"S3_ACCESS_KEY_ID":      cfg.AccessKeyID,
		"S3_SECRET_ACCESS_KEY":  cfg.SecretAccessKey,
		"MEDIA_PUBLIC_BASE_URL": cfg.PublicBaseURL,
	} {
		if strings.TrimSpace(value) == "" {
			missing = append(missing, name)
		}
	}
	if len(missing) > 0 {
		return nil, fmt.Errorf("missing s3 media config: %s", strings.Join(missing, ", "))
	}

	awsCfg := aws.Config{
		Region:      cfg.Region,
		Credentials: aws.NewCredentialsCache(credentials.NewStaticCredentialsProvider(cfg.AccessKeyID, cfg.SecretAccessKey, "")),
	}
	client := s3.NewFromConfig(awsCfg, func(options *s3.Options) {
		if cfg.Endpoint != "" {
			options.BaseEndpoint = aws.String(cfg.Endpoint)
			options.UsePathStyle = true
		}
	})
	return &S3ObjectStore{client: client, bucket: cfg.Bucket, publicBaseURL: cfg.PublicBaseURL}, nil
}

func (s *S3ObjectStore) Put(ctx context.Context, key string, body []byte, contentType string) error {
	if !validObjectKey(key) {
		return fmt.Errorf("invalid media object key")
	}
	_, err := s.client.PutObject(ctx, &s3.PutObjectInput{
		Bucket:        aws.String(s.bucket),
		Key:           aws.String(key),
		Body:          bytes.NewReader(body),
		ContentType:   aws.String(contentType),
		ContentLength: aws.Int64(int64(len(body))),
		CacheControl:  aws.String("public, max-age=31536000, immutable"),
	})
	if err != nil {
		return fmt.Errorf("put s3 media object: %w", err)
	}
	return nil
}

func (s *S3ObjectStore) Delete(ctx context.Context, key string) error {
	if !validObjectKey(key) {
		return fmt.Errorf("invalid media object key")
	}
	_, err := s.client.DeleteObject(ctx, &s3.DeleteObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
	})
	if err != nil {
		return fmt.Errorf("delete s3 media object: %w", err)
	}
	return nil
}

func (s *S3ObjectStore) PublicURL(key string) string {
	return joinPublicURL(s.publicBaseURL, key)
}
