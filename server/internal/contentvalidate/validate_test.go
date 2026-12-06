package contentvalidate

import (
	"encoding/json"
	"os"
	"strings"
	"testing"
)

type seedDocument struct {
	Items []struct {
		ID      string          `json:"id"`
		Channel string          `json:"channel"`
		Type    string          `json:"type"`
		Data    json.RawMessage `json:"data"`
	} `json:"items"`
}

func TestEmbeddedSeedMatchesValidationSchema(t *testing.T) {
	raw, err := os.ReadFile("../store/seeds/content.seed.json")
	if err != nil {
		t.Fatalf("read seed: %v", err)
	}
	var doc seedDocument
	if err := json.Unmarshal(raw, &doc); err != nil {
		t.Fatalf("decode seed: %v", err)
	}
	if len(doc.Items) == 0 {
		t.Fatal("seed is empty")
	}
	for _, item := range doc.Items {
		if err := Validate(item.Channel, item.Type, item.Data); err != nil {
			t.Errorf("%s (%s/%s): %v", item.ID, item.Channel, item.Type, err)
		}
	}
}

func TestValidateRejectsUnknownFields(t *testing.T) {
	data := json.RawMessage(`{"lines":["a"],"lede":"b","primaryLabel":"c","secondaryLabel":"d","script":"<script>"}`)
	err := Validate("life", "hero", data)
	if err == nil || !strings.Contains(err.Error(), "unknown field") {
		t.Fatalf("expected unknown field error, got %v", err)
	}
}

func TestValidateAllowsFreeformCategoryAndMinimalMoment(t *testing.T) {
	data := json.RawMessage(`{"id":"x","category":"随手拍","title":"t","excerpt":"e","frameNo":"","exif":"","date":"","location":"","accentTint":""}`)
	if err := Validate("life", "life_moment", data); err != nil {
		t.Fatalf("expected freeform category and empty metadata to pass, got %v", err)
	}
}

func TestValidateTechHeroAboutAndSiteSettings(t *testing.T) {
	hero := json.RawMessage(`{"kicker":"Dai","lines":["第一行"],"lede":"副标题","primaryLabel":"看项目","secondaryLabel":"","bgImage":"https://cdn.example/bg.webp","avatarCaption":"C++"}`)
	if err := Validate("tech", "hero", hero); err != nil {
		t.Fatalf("tech hero failed: %v", err)
	}

	about := json.RawMessage(`{"title":"关于","lede":"","milestones":[{"index":"01","label":"工具","hue":"var(--hue-qt)","text":"随便写"}],"factGroups":[{"term":"常用","items":["Go"]}]}`)
	if err := Validate("tech", "tech_about", about); err != nil {
		t.Fatalf("tech about failed: %v", err)
	}

	settings := json.RawMessage(`{"brandName":"Dai","portalButtonLabel":"门扉","channelMetas":[{"id":"tech","index":"01","label":"技术","portalDesc":"项目","sections":[{"id":"projects","label":"项目"}]}],"contactLedes":{"tech":"联系我"}}`)
	if err := Validate("tech", "site_settings", settings); err != nil {
		t.Fatalf("site settings failed: %v", err)
	}
}

func TestValidateRejectsInvalidProjectLayout(t *testing.T) {
	data := json.RawMessage(`{"key":"x","name":"x","what":"w","layout":"diagonal"}`)
	if err := Validate("tech", "tech_project", data); err == nil {
		t.Fatal("expected invalid project layout error")
	}
}

func TestValidateProjectRequiresKnownInteractiveBoundary(t *testing.T) {
	data := json.RawMessage(`{"key":"x","name":"x","tech":["Go"],"what":"w","detail":"d","link":"https://example.com","layout":"center","hue":"var(--hue-qt)","demo":"quicktranslate","demoLabel":"试玩"}`)
	err := Validate("tech", "tech_project", data)
	if err == nil || !strings.Contains(err.Error(), "requires shot") {
		t.Fatalf("expected interactive demo shot requirement, got %v", err)
	}
}

func TestValidateRejectsUnknownType(t *testing.T) {
	if err := Validate("life", "arbitrary_html", json.RawMessage(`{"html":"<script>"}`)); err == nil {
		t.Fatal("expected unsupported type error")
	}
}
