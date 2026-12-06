package contentvalidate

import (
	"encoding/json"
	"fmt"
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

func TestValidateRejectsUnsafeLinkSchemes(t *testing.T) {
	links := []string{
		"javascript:alert(1)",
		" JavaScript:alert(1)",
		"data:text/html,<script>alert(1)</script>",
		"file:///etc/passwd",
		"ftp://example.com/x",
		"//evil.example/x",
		`/\evil.example/x`,
		"https://user:pass@example.com/x",
	}
	for _, link := range links {
		t.Run(link, func(t *testing.T) {
			data := json.RawMessage(fmt.Sprintf(`{"key":"x","name":"x","what":"w","link":%q}`, link))
			err := Validate("tech", "tech_project", data)
			if err == nil {
				t.Fatalf("link %q should be rejected", link)
			}
		})
	}
}

func TestValidateAcceptsHTTPAndSiteRelativeLinks(t *testing.T) {
	data := json.RawMessage(`{"key":"x","name":"x","tech":["Go"],"what":"w","detail":"d","link":"https://github.com/d2025440304-ops/x","layout":"center","hue":"var(--hue-qt)","shot":{"src":"/images/projects/x.webp","alt":"","width":1200,"height":800}}`)
	if err := Validate("tech", "tech_project", data); err != nil {
		t.Fatalf("https link and site-relative shot src should pass, got %v", err)
	}
	// 本地与内网媒体服务是 http，它不能执行脚本，允许它不构成 XSS 面
	data = json.RawMessage(`{"key":"x","name":"x","what":"w","link":"http://api.test/x","shot":{"src":"http://api.test/media/images/x.webp","alt":"","width":10,"height":10}}`)
	if err := Validate("tech", "tech_project", data); err != nil {
		t.Fatalf("http link and shot src should pass, got %v", err)
	}
}

func TestValidateRejectsUnsafeImageSources(t *testing.T) {
	for _, tc := range []struct {
		name    string
		channel string
		typ     string
		data    string
	}{
		{
			name:    "hero background",
			channel: "tech",
			typ:     "hero",
			data:    `{"lines":["a"],"lede":"b","bgImage":"javascript:alert(1)"}`,
		},
		{
			name:    "life moment image",
			channel: "life",
			typ:     "life_moment",
			data:    `{"id":"x","title":"t","excerpt":"e","image":"data:image/svg+xml;base64,PHN2Zz4="}`,
		},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if err := Validate(tc.channel, tc.typ, json.RawMessage(tc.data)); err == nil {
				t.Fatalf("unsafe image source in %s should be rejected", tc.name)
			}
		})
	}
}

func TestValidateSiteSettingsLinkAndEmailShapes(t *testing.T) {
	rejected := []string{
		`{"brandName":"Dai","githubUrl":"javascript:alert(1)"}`,
		`{"brandName":"Dai","siteRepoUrl":"//evil.example/repo"}`,
		`{"brandName":"Dai","contactEmail":"a@b.com?bcc=x@y.com"}`,
		`{"brandName":"Dai","contactEmail":"not-an-email"}`,
	}
	for _, payload := range rejected {
		t.Run(payload, func(t *testing.T) {
			if err := Validate("tech", "site_settings", json.RawMessage(payload)); err == nil {
				t.Fatalf("settings payload should be rejected: %s", payload)
			}
		})
	}

	accepted := json.RawMessage(`{"brandName":"Dai","githubUrl":"https://github.com/d2025440304-ops","siteRepoUrl":"https://github.com/d2025440304-ops/personal-website","contactEmail":"d2025440304@gmail.com"}`)
	if err := Validate("tech", "site_settings", accepted); err != nil {
		t.Fatalf("https links and a plain email should pass, got %v", err)
	}
}
