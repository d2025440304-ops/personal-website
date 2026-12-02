# AGENTS.md

## 验证
- `npm run lint`（oxlint）
- `npm test`（vitest，单测 + 组件测试都在 `src/*.test.*`，纯逻辑用 Node crypto 当参照，组件走 jsdom）
- `npm run build`（tsc -b + vite build）

## 部署
- push 到 `main` 即由 GitHub Actions 部署到 GitHub Pages（自定义域名 dbexy.me）。
- 用户偏好：改完验证通过后直接提交并 push，否则线上不会更新。

## 设计约定
- 暗场展厅风格：色板、作品环境光（`--hue-*`）、字体、按钮、链接、章节网格都在 `src/index.css`，新组件复用它们。
- 页面本身几乎不用颜色，颜色留给作品；首屏是跟随鼠标的光场，项目截图用 CSS 滚动驱动动画（`animation-timeline: view()`）亮起。
- 标题用思源宋体（`@fontsource/noto-serif-sc`，只引 600 和 900），不用 Google Fonts CDN。
- 开场 `Gate.tsx` 盖在主页上方：P2P 网络（`network.ts`）+ 真实 SHA-256 哈希链（`chain.ts` + `sha256.ts`），前四块 nonce 预挖写死、改了区块内容必须重新挖；访客块按实测算力定难度现场挖矿。入场状态存在 sessionStorage 的 `dai.entered`。
