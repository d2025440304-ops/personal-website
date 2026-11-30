# AGENTS.md

## 验证
- `npm run lint`（oxlint）
- `npm run build`（tsc -b + vite build）

## 部署
- push 到 `main` 即由 GitHub Actions 部署到 GitHub Pages（自定义域名 dbexy.me）。
- 用户偏好：改完验证通过后直接提交并 push，否则线上不会更新。

## 设计约定
- 暗场展厅风格：色板、作品环境光（`--hue-*`）、字体、按钮、链接、章节网格都在 `src/index.css`，新组件复用它们。
- 页面本身几乎不用颜色，颜色留给作品；首屏是跟随鼠标的光场，项目截图用 CSS 滚动驱动动画（`animation-timeline: view()`）亮起。
- 标题用思源宋体（`@fontsource/noto-serif-sc`，只引 600 和 900），不用 Google Fonts CDN。
- 开场 `Gate.tsx` 盖在主页上方，重演 QuickTranslate `RaceProvider` 的竞速（端点名、60s 冷却取自其源码）；入场状态存在 sessionStorage 的 `dai.entered`。
