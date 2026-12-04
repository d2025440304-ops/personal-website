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

func TestValidateRejectsBadEnum(t *testing.T) {
	data := json.RawMessage(`{"id":"x","frameNo":"1","date":"d","location":"l","category":"任意","title":"t","excerpt":"e","exif":"x","accentTint":"1 2 3"}`)
	if err := Validate("life", "life_moment", data); err == nil {
		t.Fatal("expected invalid category error")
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
