package contentvalidate

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"strings"
)

type object map[string]any

// Validate 校验一条内容是否符合它声明的 channel/type schema。
// 管理后台可以接受 JSON，但后端必须重新验证；前端校验永远不能替代服务端边界。
func Validate(channel, typ string, data json.RawMessage) error {
	obj, err := decodeObject(data)
	if err != nil {
		return err
	}

	switch channel + "/" + typ {
	case "life/hero", "study/hero", "thoughts/hero":
		return validateHero(obj)
	case "life/life_moment":
		return validateLifeMoment(obj)
	case "life/life_rhythm":
		return validateLifeRhythm(obj)
	case "study/study_track":
		return validateStudyTrack(obj)
	case "study/study_note":
		return validateStudyNote(obj)
	case "thoughts/thought_essay":
		return validateThoughtEssay(obj)
	case "thoughts/thought_fragment":
		return validateThoughtFragment(obj)
	case "tech/tech_project":
		return validateProject(obj)
	default:
		return fmt.Errorf("unsupported content type %s/%s", channel, typ)
	}
}

func decodeObject(data json.RawMessage) (object, error) {
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.UseNumber()
	var value any
	if err := decoder.Decode(&value); err != nil {
		return nil, fmt.Errorf("data must be valid json: %w", err)
	}
	var extra any
	if err := decoder.Decode(&extra); !errors.Is(err, io.EOF) {
		return nil, fmt.Errorf("data must contain exactly one json value")
	}
	obj, ok := value.(map[string]any)
	if !ok {
		return nil, fmt.Errorf("data must be a json object")
	}
	return obj, nil
}

func rejectUnknown(obj object, allowed ...string) error {
	seen := make(map[string]bool, len(allowed))
	for _, key := range allowed {
		seen[key] = true
	}
	for key := range obj {
		if !seen[key] {
			return fmt.Errorf("unknown field %q", key)
		}
	}
	return nil
}

func requiredString(obj object, key string) error {
	value, ok := obj[key].(string)
	if !ok || strings.TrimSpace(value) == "" {
		return fmt.Errorf("field %s must be a non-empty string", key)
	}
	return nil
}

func optionalString(obj object, key string) error {
	value, exists := obj[key]
	if !exists || value == nil {
		return nil
	}
	text, ok := value.(string)
	if !ok || strings.TrimSpace(text) == "" {
		return fmt.Errorf("field %s must be a non-empty string when present", key)
	}
	return nil
}

func requiredStringArray(obj object, key string) error {
	items, ok := obj[key].([]any)
	if !ok || len(items) == 0 {
		return fmt.Errorf("field %s must be a non-empty string array", key)
	}
	for _, item := range items {
		text, ok := item.(string)
		if !ok || strings.TrimSpace(text) == "" {
			return fmt.Errorf("field %s must only contain non-empty strings", key)
		}
	}
	return nil
}

func enumString(obj object, key string, allowed ...string) error {
	value, ok := obj[key].(string)
	if !ok {
		return fmt.Errorf("field %s must be a string", key)
	}
	for _, candidate := range allowed {
		if value == candidate {
			return nil
		}
	}
	return fmt.Errorf("field %s must be one of %s", key, strings.Join(allowed, ", "))
}

func validateHero(obj object) error {
	if err := rejectUnknown(obj, "lines", "lede", "primaryLabel", "secondaryLabel"); err != nil {
		return err
	}
	for _, key := range []string{"lede", "primaryLabel", "secondaryLabel"} {
		if err := requiredString(obj, key); err != nil {
			return err
		}
	}
	return requiredStringArray(obj, "lines")
}

func validateLifeMoment(obj object) error {
	if err := rejectUnknown(obj, "id", "frameNo", "date", "location", "category", "title", "excerpt", "exif", "accentTint", "image"); err != nil {
		return err
	}
	for _, key := range []string{"id", "frameNo", "date", "location", "title", "excerpt", "exif", "accentTint"} {
		if err := requiredString(obj, key); err != nil {
			return err
		}
	}
	if err := enumString(obj, "category", "光影", "城市", "日常"); err != nil {
		return err
	}
	return optionalString(obj, "image")
}

func validateLifeRhythm(obj object) error {
	if err := rejectUnknown(obj, "label", "hueVar", "tags"); err != nil {
		return err
	}
	if err := requiredString(obj, "label"); err != nil {
		return err
	}
	if err := requiredString(obj, "hueVar"); err != nil {
		return err
	}
	return requiredStringArray(obj, "tags")
}

func validateStudyTrack(obj object) error {
	if err := rejectUnknown(obj, "id", "num", "title", "status", "hueVar", "summary", "topics"); err != nil {
		return err
	}
	for _, key := range []string{"id", "num", "title", "hueVar", "summary"} {
		if err := requiredString(obj, key); err != nil {
			return err
		}
	}
	if err := enumString(obj, "status", "深入中", "已成体系", "持续补充"); err != nil {
		return err
	}
	return requiredStringArray(obj, "topics")
}

func validateStudyNote(obj object) error {
	if err := rejectUnknown(obj, "id", "kind", "date", "title", "topic", "summary", "takeaways"); err != nil {
		return err
	}
	for _, key := range []string{"id", "date", "title", "topic", "summary"} {
		if err := requiredString(obj, key); err != nil {
			return err
		}
	}
	if err := enumString(obj, "kind", "笔记", "书单"); err != nil {
		return err
	}
	return requiredStringArray(obj, "takeaways")
}

func validateThoughtEssay(obj object) error {
	if err := rejectUnknown(obj, "id", "num", "date", "topic", "title", "lead", "paragraphs"); err != nil {
		return err
	}
	for _, key := range []string{"id", "num", "date", "title", "lead"} {
		if err := requiredString(obj, key); err != nil {
			return err
		}
	}
	if err := enumString(obj, "topic", "秩序", "创作", "慢行"); err != nil {
		return err
	}
	return requiredStringArray(obj, "paragraphs")
}

func validateThoughtFragment(obj object) error {
	if err := rejectUnknown(obj, "id", "quote", "context", "date"); err != nil {
		return err
	}
	for _, key := range []string{"id", "quote", "context", "date"} {
		if err := requiredString(obj, key); err != nil {
			return err
		}
	}
	return nil
}

func positiveInt(value any) bool {
	number, ok := value.(json.Number)
	if !ok {
		return false
	}
	parsed, err := number.Int64()
	return err == nil && parsed > 0
}

func validateProject(obj object) error {
	if err := rejectUnknown(obj, "key", "name", "tech", "what", "detail", "link", "layout", "hue", "shot", "demo", "demoLabel"); err != nil {
		return err
	}
	for _, key := range []string{"key", "name", "what", "detail", "link", "hue"} {
		if err := requiredString(obj, key); err != nil {
			return err
		}
	}
	if err := requiredStringArray(obj, "tech"); err != nil {
		return err
	}
	if err := enumString(obj, "layout", "center", "split", "code"); err != nil {
		return err
	}
	if err := optionalString(obj, "demoLabel"); err != nil {
		return err
	}

	var demo string
	if value, exists := obj["demo"]; exists && value != nil {
		text, ok := value.(string)
		if !ok || (text != "quicktranslate" && text != "claude-gui" && text != "code-panel") {
			return fmt.Errorf("field demo must be one of quicktranslate, claude-gui, code-panel")
		}
		demo = text
	}

	shot, hasShot := obj["shot"]
	if hasShot && shot != nil {
		shotObj, ok := shot.(map[string]any)
		if !ok {
			return fmt.Errorf("field shot must be an object")
		}
		if err := rejectUnknown(shotObj, "src", "alt", "width", "height"); err != nil {
			return err
		}
		if err := requiredString(shotObj, "src"); err != nil {
			return err
		}
		if err := requiredString(shotObj, "alt"); err != nil {
			return err
		}
		if !positiveInt(shotObj["width"]) || !positiveInt(shotObj["height"]) {
			return fmt.Errorf("shot width and height must be positive integers")
		}
	}
	if (demo == "quicktranslate" || demo == "claude-gui") && (!hasShot || obj["demoLabel"] == nil) {
		return fmt.Errorf("interactive project demo requires shot and demoLabel")
	}
	if !hasShot && demo != "code-panel" {
		return fmt.Errorf("project without shot must use the code-panel demo")
	}
	return nil
}
