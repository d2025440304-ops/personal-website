# AGENTS.md

## 验证
- `npm run lint`（oxlint）
- `npm test`（vitest，单测 + 组件测试都在 `src/*.test.*`，纯逻辑用 Node crypto 当参照，组件走 jsdom）
- `npm run test:coverage`（CI 跑这个，`vite.config.ts` 里的阈值会真正生效）
- `npm run test:e2e`（Playwright，首次需 `npx playwright install`）
- `npm run build`（tsc -b + vite build）

## 测试约定
- 哈希、PoW、挖矿读数一律用 Node `crypto` 独立重算当参照，不信任实现本身。
- 时间线类行为（开场、挖矿、冷却）用假时钟 + 手动 rAF 队列驱动，不靠真实等待；随机延迟用 `vi.spyOn(Math, 'random')` 钉成确定值。
- 新增或修改 CSS 颜色后跑 `src/tokens.test.ts`：文字 ≥ 4.5:1、必要控件边框 ≥ 3:1。

## 部署
- push 到 `main` 即由 GitHub Actions 部署到 GitHub Pages（自定义域名 dbexy.me）。
- 用户偏好：改完验证通过后直接提交并 push，否则线上不会更新。

## 设计约定
- 当前视觉方向是「冷昼立面 / 黑场档案」：纯黑 `#070708`、纸白、图 1 提取的冷蓝信号色；硬边细线、真实图像、克制排版，不用玻璃卡片、彩色光晕、金属渐变字或四频道彩虹 hue。
- 首屏 `Hero.tsx` 使用 `src/assets/rooftop-sky.webp` 的竖切片平铺展开动画；`App.tsx` 的黑场白鸽过渡使用 `src/assets/void-doves.webp`；头像使用 `src/assets/avatar.webp`（已裁掉左下角标志）。
- 桌面端是满屏图像首屏；移动端是上图下文，不做桌面构图的简单缩放。导航在移动端拆成顶部 Logo/索引与底部四频道栏。
- 首次访问只保留技术频道 `Gate.tsx` 的 P2P/SHA-256 区块门；生活/学习/感悟旧 Canvas 开场已废除。Portal 是纯文字频道索引层，频道切换用短促快门动画。
- 标题使用系统中文宋体栈，不再引入 `@fontsource/noto-serif-sc`；不要恢复大体积字体分片 CSS。
- 文字只用 `--text` / `--text-soft`（8.17:1）/ `--text-faint`（4.95:1）三档，别再写 `rgb(240 239 234 / 40%)` 这种散落透明度：低透明度压深底会掉到 4.5:1 以下。
- 控件（按钮、输入框）的边界用 `--line-control` / `--gate-line-control`（≥ 3:1）；`--line` / `--line-strong` 只画装饰线，不承担控件轮廓。
- 长标题在 `_` 后换行用 `<Breakable>`（内部是 `<wbr>`），不要插零宽空格——读屏会念成停顿，复制也会带走隐形字符。
