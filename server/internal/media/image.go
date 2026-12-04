package media

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"image"
	"image/jpeg"
	"image/png"
	"io"

	"github.com/disintegration/imaging"
	webp "github.com/gen2brain/webp"
)

const (
	MaxUploadBytes     = 10 << 20 // 10 MiB；超过这个尺寸的照片应先由上传者自行压缩
	MaxSourceDimension = 8000
	MaxSourcePixels    = 40_000_000
	MaxOutputDimension = 2400
	webpOutputQuality  = 82
	processedMediaMIME = "image/webp"
	processedMediaExt  = ".webp"
)

var ErrInvalidImage = errors.New("invalid image")

// ProcessedImage 是统一处理后的图片字节和元数据。
type ProcessedImage struct {
	Data     []byte
	Width    int
	Height   int
	Size     int64
	SHA256   string
	MimeType string
	Ext      string
}

func invalidImage(format string, args ...any) error {
	return fmt.Errorf("%w: %s", ErrInvalidImage, fmt.Sprintf(format, args...))
}

func sniffImageFormat(data []byte) string {
	switch {
	case len(data) >= 3 && data[0] == 0xff && data[1] == 0xd8 && data[2] == 0xff:
		return "jpeg"
	case len(data) >= 8 && bytes.Equal(data[:8], []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'}):
		return "png"
	case len(data) >= 12 && string(data[:4]) == "RIFF" && string(data[8:12]) == "WEBP":
		return "webp"
	default:
		return ""
	}
}

func decodeConfig(format string, data []byte) (image.Config, error) {
	switch format {
	case "jpeg":
		return jpeg.DecodeConfig(bytes.NewReader(data))
	case "png":
		return png.DecodeConfig(bytes.NewReader(data))
	case "webp":
		return webp.DecodeConfig(bytes.NewReader(data))
	default:
		return image.Config{}, invalidImage("only JPEG, PNG and WebP images are supported")
	}
}

func decodeStillImage(format string, data []byte) (image.Image, error) {
	if format == "webp" {
		frames, err := webp.DecodeAll(bytes.NewReader(data), webp.Options{AutoRotate: true})
		if err != nil {
			return nil, invalidImage("webp decode failed")
		}
		if len(frames.Image) != 1 {
			return nil, invalidImage("animated WebP is not supported; upload a still image")
		}
		return frames.Image[0], nil
	}
	img, err := imaging.Decode(bytes.NewReader(data), imaging.AutoOrientation(true))
	if err != nil {
		return nil, invalidImage("%s decode failed", format)
	}
	return img, nil
}

// ProcessImage 解码、校验、按 EXIF 转正、限制尺寸并统一编码为 WebP。
// 重新编码会丢弃 EXIF/XMP 等元数据，也能挡住把非图片内容伪装成图片的常见路径。
func ProcessImage(input io.Reader) (ProcessedImage, error) {
	data, err := io.ReadAll(io.LimitReader(input, MaxUploadBytes+1))
	if err != nil {
		return ProcessedImage{}, fmt.Errorf("read image upload: %w", err)
	}
	if len(data) == 0 {
		return ProcessedImage{}, invalidImage("empty file")
	}
	if len(data) > MaxUploadBytes {
		return ProcessedImage{}, invalidImage("image exceeds 10 MiB limit")
	}
	format := sniffImageFormat(data)
	if format == "" {
		return ProcessedImage{}, invalidImage("only JPEG, PNG and WebP images are supported")
	}

	cfg, err := decodeConfig(format, data)
	if err != nil {
		return ProcessedImage{}, invalidImage("image header cannot be decoded")
	}
	if cfg.Width <= 0 || cfg.Height <= 0 || cfg.Width > MaxSourceDimension || cfg.Height > MaxSourceDimension || int64(cfg.Width)*int64(cfg.Height) > MaxSourcePixels {
		return ProcessedImage{}, invalidImage("image dimensions are outside supported limits")
	}

	img, err := decodeStillImage(format, data)
	if err != nil {
		return ProcessedImage{}, err
	}
	bounds := img.Bounds()
	if bounds.Dx() > MaxOutputDimension || bounds.Dy() > MaxOutputDimension {
		img = imaging.Fit(img, MaxOutputDimension, MaxOutputDimension, imaging.Lanczos)
	}

	var out bytes.Buffer
	if err := webp.Encode(&out, img, webp.Options{Quality: webpOutputQuality, Method: 4}); err != nil {
		return ProcessedImage{}, fmt.Errorf("encode processed webp: %w", err)
	}
	encoded := out.Bytes()
	sum := sha256.Sum256(encoded)
	finalBounds := img.Bounds()
	return ProcessedImage{
		Data:     encoded,
		Width:    finalBounds.Dx(),
		Height:   finalBounds.Dy(),
		Size:     int64(len(encoded)),
		SHA256:   hex.EncodeToString(sum[:]),
		MimeType: processedMediaMIME,
		Ext:      processedMediaExt,
	}, nil
}
