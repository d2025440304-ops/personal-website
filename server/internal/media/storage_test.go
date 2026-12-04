package media

import (
	"context"
	"strings"
	"testing"

	"github.com/aws/aws-sdk-go-v2/service/s3"
)

type fakeS3API struct {
	putInput    *s3.PutObjectInput
	deleteInput *s3.DeleteObjectInput
}

func (f *fakeS3API) PutObject(_ context.Context, params *s3.PutObjectInput, _ ...func(*s3.Options)) (*s3.PutObjectOutput, error) {
	f.putInput = params
	return &s3.PutObjectOutput{}, nil
}

func (f *fakeS3API) DeleteObject(_ context.Context, params *s3.DeleteObjectInput, _ ...func(*s3.Options)) (*s3.DeleteObjectOutput, error) {
	f.deleteInput = params
	return &s3.DeleteObjectOutput{}, nil
}

func TestS3ObjectStorePutDeleteUseImmutableMediaKey(t *testing.T) {
	client := &fakeS3API{}
	objects := &S3ObjectStore{client: client, bucket: "media-bucket", publicBaseURL: "https://cdn.example"}
	key := "images/" + strings.Repeat("a", 64) + ".webp"

	if err := objects.Put(context.Background(), key, []byte("webp-bytes"), "image/webp"); err != nil {
		t.Fatalf("put object: %v", err)
	}
	if client.putInput == nil || *client.putInput.Bucket != "media-bucket" || *client.putInput.Key != key {
		t.Fatalf("unexpected put input: %+v", client.putInput)
	}
	if *client.putInput.ContentType != "image/webp" || *client.putInput.ContentLength != int64(len("webp-bytes")) {
		t.Fatalf("missing media content metadata: %+v", client.putInput)
	}
	if *client.putInput.CacheControl != "public, max-age=31536000, immutable" {
		t.Fatalf("media objects must be immutable-cacheable, got %q", *client.putInput.CacheControl)
	}

	if err := objects.Delete(context.Background(), key); err != nil {
		t.Fatalf("delete object: %v", err)
	}
	if client.deleteInput == nil || *client.deleteInput.Key != key {
		t.Fatalf("unexpected delete input: %+v", client.deleteInput)
	}
	if got := objects.PublicURL(key); got != "https://cdn.example/"+key {
		t.Fatalf("unexpected public url %q", got)
	}
}

func TestObjectStoresRejectTraversalKeys(t *testing.T) {
	client := &fakeS3API{}
	s3Objects := &S3ObjectStore{client: client, bucket: "media-bucket", publicBaseURL: "https://cdn.example"}
	if err := s3Objects.Put(context.Background(), "../secret", []byte("x"), "image/webp"); err == nil {
		t.Fatal("s3 store should reject traversal object key")
	}
	if client.putInput != nil {
		t.Fatal("invalid key must not reach S3 client")
	}

	localObjects, err := NewLocalObjectStore(t.TempDir(), "http://localhost:8080/media")
	if err != nil {
		t.Fatalf("create local store: %v", err)
	}
	if err := localObjects.Put(context.Background(), "../secret", []byte("x"), "image/webp"); err == nil {
		t.Fatal("local store should reject traversal object key")
	}
	if err := localObjects.Delete(context.Background(), "images/../secret.webp"); err == nil {
		t.Fatal("local delete should reject traversal object key")
	}
}

func TestNewS3ObjectStoreRequiresExplicitCredentialsAndPublicURL(t *testing.T) {
	_, err := NewS3ObjectStore(S3Config{})
	if err == nil || !strings.Contains(err.Error(), "S3_BUCKET") {
		t.Fatalf("expected missing config error, got %v", err)
	}
}
