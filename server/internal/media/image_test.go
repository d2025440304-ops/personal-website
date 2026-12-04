package media

import (
	"bytes"
	"errors"
	"image"
	"image/jpeg"
	"image/png"
	"strings"
	"testing"

	webp "github.com/gen2brain/webp"
)

func testJPEGWithOrientation(t *testing.T, width, height int, orientation uint16) []byte {
	t.Helper()
	img := image.NewNRGBA(image.Rect(0, 0, width, height))
	var plain bytes.Buffer
	if err := jpeg.Encode(&plain, img, nil); err != nil {
		t.Fatalf("encode test jpeg: %v", err)
	}
	// 最小合法 EXIF APP1：大端 TIFF，单个 Orientation tag。orientation=6 表示需要顺时针旋转 90°。
	exif := []byte{'E', 'x', 'i', 'f', 0, 0, 'M', 'M', 0, 42, 0, 0, 0, 8, 0, 1, 1, 18, 0, 3, 0, 0, 0, 1, 0, byte(orientation), 0, 0, 0, 0, 0, 0}
	segmentLength := len(exif) + 2
	out := make([]byte, 0, plain.Len()+segmentLength+2)
	raw := plain.Bytes()
	out = append(out, raw[:2]...)
	out = append(out, 0xff, 0xe1, byte(segmentLength>>8), byte(segmentLength))
	out = append(out, exif...)
	out = append(out, raw[2:]...)
	return out
}

func testPNG(t *testing.T, width, height int) []byte {
	t.Helper()
	img := image.NewNRGBA(image.Rect(0, 0, width, height))
	var out bytes.Buffer
	if err := png.Encode(&out, img); err != nil {
		t.Fatalf("encode test png: %v", err)
	}
	return out.Bytes()
}

func TestProcessImageConvertsPNGToWebP(t *testing.T) {
	processed, err := ProcessImage(bytes.NewReader(testPNG(t, 120, 80)))
	if err != nil {
		t.Fatalf("process png: %v", err)
	}
	if processed.MimeType != "image/webp" || processed.Width != 120 || processed.Height != 80 {
		t.Fatalf("unexpected processed metadata: %+v", processed)
	}
	decoded, err := webp.Decode(bytes.NewReader(processed.Data))
	if err != nil {
		t.Fatalf("processed output is not decodable webp: %v", err)
	}
	if got := decoded.Bounds(); got.Dx() != 120 || got.Dy() != 80 {
		t.Fatalf("unexpected decoded bounds: %v", got)
	}
	if len(processed.SHA256) != 64 {
		t.Fatalf("expected sha256 hex, got %q", processed.SHA256)
	}
}

func TestProcessImageAppliesEXIFOrientation(t *testing.T) {
	processed, err := ProcessImage(bytes.NewReader(testJPEGWithOrientation(t, 80, 40, 6)))
	if err != nil {
		t.Fatalf("process orientation jpeg: %v", err)
	}
	if processed.Width != 40 || processed.Height != 80 {
		t.Fatalf("orientation 6 should transpose dimensions to 40x80, got %dx%d", processed.Width, processed.Height)
	}
}

func TestProcessImageResizesLargeImage(t *testing.T) {
	processed, err := ProcessImage(bytes.NewReader(testPNG(t, 3000, 1500)))
	if err != nil {
		t.Fatalf("process large png: %v", err)
	}
	if processed.Width != 2400 || processed.Height != 1200 {
		t.Fatalf("expected resize to 2400x1200, got %dx%d", processed.Width, processed.Height)
	}
}

func TestProcessImageRejectsNonImage(t *testing.T) {
	_, err := ProcessImage(strings.NewReader("this is definitely not an image"))
	if !errors.Is(err, ErrInvalidImage) {
		t.Fatalf("expected invalid image error, got %v", err)
	}
}
