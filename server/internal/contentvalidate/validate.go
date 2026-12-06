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
	case "life/hero", "study/hero", "thoughts/hero", "tech/hero":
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
	case "tech/tech_about":
		return validateTechAbout(obj)
	case "tech/site_settings":
		return validateSiteSettings(obj)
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

func stringField(obj object, key string) error {
	value, exists := obj[key]
	if !exists || value == nil {
		return nil
	}
	if _, ok := value.(string); !ok {
		return fmt.Errorf("field %s must be a string", key)
	}
	return nil
}

func stringArrayField(obj object, key string) error {
	value, exists := obj[key]
	if !exists || value == nil {
		return nil
	}
	items, ok := value.([]any)
	if !ok {
		return fmt.Errorf("field %s must be a string array", key)
	}
	for _, item := range items {
		if _, ok := item.(string); !ok {
			return fmt.Errorf("field %s must only contain strings", key)
		}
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
	if err := rejectUnknown(obj,
		"lines", "lede", "primaryLabel", "secondaryLabel",
		"kicker", "bgImage", "bgAlt", "avatarImage", "avatarCaption", "scrollHint",
		"dovesQuote", "dovesImage", "sectionTitle1", "sectionIntro1", "sectionTitle2", "sectionIntro2", "projectLinkLabel",
	); err != nil {
		return err
	}
	if err := requiredString(obj, "lede"); err != nil {
		return err
	}
	for _, key := range []string{
		"primaryLabel", "secondaryLabel", "kicker", "bgImage", "bgAlt",
		"avatarImage", "avatarCaption", "scrollHint", "dovesQuote", "dovesImage",
		"sectionTitle1", "sectionIntro1", "sectionTitle2", "sectionIntro2", "projectLinkLabel",
	} {
		if err := stringField(obj, key); err != nil {
			return err
		}
	}
	for _, key := range []string{"bgImage", "avatarImage", "dovesImage"} {
		if err := optionalURLField(obj, key); err != nil {
			return err
		}
	}
	return requiredStringArray(obj, "lines")
}

func validateLifeMoment(obj object) error {
	if err := rejectUnknown(obj, "id", "frameNo", "date", "location", "category", "title", "excerpt", "exif", "accentTint", "image"); err != nil {
		return err
	}
	for _, key := range []string{"id", "title", "excerpt"} {
		if err := requiredString(obj, key); err != nil {
			return err
		}
	}
	for _, key := range []string{"frameNo", "date", "location", "category", "exif", "accentTint", "image"} {
		if err := stringField(obj, key); err != nil {
			return err
		}
	}
	return optionalURLField(obj, "image")
}

func validateLifeRhythm(obj object) error {
	if err := rejectUnknown(obj, "label", "hueVar", "tags"); err != nil {
		return err
	}
	if err := requiredString(obj, "label"); err != nil {
		return err
	}
	if err := stringField(obj, "hueVar"); err != nil {
		return err
	}
	return stringArrayField(obj, "tags")
}

func validateStudyTrack(obj object) error {
	if err := rejectUnknown(obj, "id", "num", "title", "status", "hueVar", "summary", "topics"); err != nil {
		return err
	}
	for _, key := range []string{"id", "title", "summary"} {
		if err := requiredString(obj, key); err != nil {
			return err
		}
	}
	for _, key := range []string{"num", "status", "hueVar"} {
		if err := stringField(obj, key); err != nil {
			return err
		}
	}
	return stringArrayField(obj, "topics")
}

func validateStudyNote(obj object) error {
	if err := rejectUnknown(obj, "id", "kind", "date", "title", "topic", "summary", "takeaways"); err != nil {
		return err
	}
	for _, key := range []string{"id", "title", "summary"} {
		if err := requiredString(obj, key); err != nil {
			return err
		}
	}
	for _, key := range []string{"kind", "date", "topic"} {
		if err := stringField(obj, key); err != nil {
			return err
		}
	}
	return stringArrayField(obj, "takeaways")
}

func validateThoughtEssay(obj object) error {
	if err := rejectUnknown(obj, "id", "num", "date", "topic", "title", "lead", "paragraphs"); err != nil {
		return err
	}
	for _, key := range []string{"id", "title", "lead"} {
		if err := requiredString(obj, key); err != nil {
			return err
		}
	}
	for _, key := range []string{"num", "date", "topic"} {
		if err := stringField(obj, key); err != nil {
			return err
		}
	}
	return requiredStringArray(obj, "paragraphs")
}

func validateThoughtFragment(obj object) error {
	if err := rejectUnknown(obj, "id", "quote", "context", "date"); err != nil {
		return err
	}
	for _, key := range []string{"id", "quote"} {
		if err := requiredString(obj, key); err != nil {
			return err
		}
	}
	for _, key := range []string{"context", "date"} {
		if err := stringField(obj, key); err != nil {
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
	for _, key := range []string{"key", "name", "what"} {
		if err := requiredString(obj, key); err != nil {
			return err
		}
	}
	for _, key := range []string{"detail", "link", "hue", "demoLabel"} {
		if err := stringField(obj, key); err != nil {
			return err
		}
	}
	if err := optionalURLField(obj, "link"); err != nil {
		return err
	}
	if err := stringArrayField(obj, "tech"); err != nil {
		return err
	}
	if layoutVal, exists := obj["layout"]; exists && layoutVal != nil && layoutVal != "" {
		if err := enumString(obj, "layout", "center", "split", "code"); err != nil {
			return err
		}
	}

	var demo string
	if value, exists := obj["demo"]; exists && value != nil && value != "" {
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
		if err := requiredURLField(shotObj, "src"); err != nil {
			return err
		}
		if err := stringField(shotObj, "alt"); err != nil {
			return err
		}
		if !positiveInt(shotObj["width"]) || !positiveInt(shotObj["height"]) {
			return fmt.Errorf("shot width and height must be positive integers")
		}
	}
	if (demo == "quicktranslate" || demo == "claude-gui") && (!hasShot || obj["demoLabel"] == nil) {
		return fmt.Errorf("interactive project demo requires shot and demoLabel")
	}
	return nil
}

func validateTechAbout(obj object) error {
	if err := rejectUnknown(obj, "title", "lede", "milestones", "factGroups"); err != nil {
		return err
	}
	if err := requiredString(obj, "title"); err != nil {
		return err
	}
	if err := stringField(obj, "lede"); err != nil {
		return err
	}
	if rawMilestones, exists := obj["milestones"]; exists && rawMilestones != nil {
		items, ok := rawMilestones.([]any)
		if !ok {
			return fmt.Errorf("field milestones must be an array")
		}
		for _, item := range items {
			m, ok := item.(map[string]any)
			if !ok {
				return fmt.Errorf("milestone must be an object")
			}
			if err := rejectUnknown(m, "index", "label", "hue", "text"); err != nil {
				return err
			}
			for _, key := range []string{"label", "text"} {
				if err := requiredString(m, key); err != nil {
					return err
				}
			}
			for _, key := range []string{"index", "hue"} {
				if err := stringField(m, key); err != nil {
					return err
				}
			}
		}
	}
	if rawGroups, exists := obj["factGroups"]; exists && rawGroups != nil {
		items, ok := rawGroups.([]any)
		if !ok {
			return fmt.Errorf("field factGroups must be an array")
		}
		for _, item := range items {
			g, ok := item.(map[string]any)
			if !ok {
				return fmt.Errorf("factGroup must be an object")
			}
			if err := rejectUnknown(g, "term", "hue", "items"); err != nil {
				return err
			}
			if err := requiredString(g, "term"); err != nil {
				return err
			}
			if err := stringField(g, "hue"); err != nil {
				return err
			}
			if err := stringArrayField(g, "items"); err != nil {
				return err
			}
		}
	}
	return nil
}

func validateSiteSettings(obj object) error {
	if err := rejectUnknown(obj,
		"brandName", "portalButtonLabel", "portalBrand", "portalTitle", "portalSub", "portalHint",
		"channelMetas", "contactTitle", "contactEmail", "contactCopyLabel", "contactMailLabel",
		"githubLabel", "githubUrl", "siteRepoLabel", "siteRepoUrl", "footerPrefix",
		"replayLabel", "portalSwitchLabel", "contactLedes",
	); err != nil {
		return err
	}
	if err := requiredString(obj, "brandName"); err != nil {
		return err
	}
	for _, key := range []string{
		"portalButtonLabel", "portalBrand", "portalTitle", "portalSub", "portalHint",
		"contactTitle", "contactEmail", "contactCopyLabel", "contactMailLabel",
		"githubLabel", "githubUrl", "siteRepoLabel", "siteRepoUrl", "footerPrefix",
		"replayLabel", "portalSwitchLabel",
	} {
		if err := stringField(obj, key); err != nil {
			return err
		}
	}
	for _, key := range []string{"githubUrl", "siteRepoUrl"} {
		if err := optionalURLField(obj, key); err != nil {
			return err
		}
	}
	if err := optionalEmailField(obj, "contactEmail"); err != nil {
		return err
	}
	if rawMetas, exists := obj["channelMetas"]; exists && rawMetas != nil {
		items, ok := rawMetas.([]any)
		if !ok {
			return fmt.Errorf("field channelMetas must be an array")
		}
		for _, item := range items {
			meta, ok := item.(map[string]any)
			if !ok {
				return fmt.Errorf("channelMeta must be an object")
			}
			if err := rejectUnknown(meta, "id", "index", "label", "portalDesc", "sections"); err != nil {
				return err
			}
			if err := enumString(meta, "id", "life", "study", "thoughts", "tech"); err != nil {
				return err
			}
			for _, key := range []string{"index", "label", "portalDesc"} {
				if err := stringField(meta, key); err != nil {
					return err
				}
			}
			if rawSections, hasSections := meta["sections"]; hasSections && rawSections != nil {
				sections, ok := rawSections.([]any)
				if !ok {
					return fmt.Errorf("channelMeta.sections must be an array")
				}
				for _, rawSection := range sections {
					sec, ok := rawSection.(map[string]any)
					if !ok {
						return fmt.Errorf("channel section must be an object")
					}
					if err := rejectUnknown(sec, "id", "label"); err != nil {
						return err
					}
					for _, key := range []string{"id", "label"} {
						if err := requiredString(sec, key); err != nil {
							return err
						}
					}
				}
			}
		}
	}
	if rawLedes, exists := obj["contactLedes"]; exists && rawLedes != nil {
		ledes, ok := rawLedes.(map[string]any)
		if !ok {
			return fmt.Errorf("field contactLedes must be an object")
		}
		if err := rejectUnknown(ledes, "life", "study", "thoughts", "tech"); err != nil {
			return err
		}
		for _, ch := range []string{"life", "study", "thoughts", "tech"} {
			if err := stringField(ledes, ch); err != nil {
				return err
			}
		}
	}
	return nil
}
