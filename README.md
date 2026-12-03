# personal-website

个人独立网站，基于 React + TypeScript + Vite，通过 GitHub Actions 自动部署到 GitHub Pages（自定义域名 dbexy.me）。

**在线地址**：https://dbexy.me/（GitHub Pages 默认域名 https://d2025440304-ops.github.io/personal-website/ 会 301 到 dbexy.me，是同一站点）

## 站点结构

- **首次访问**：先看技术频道的开场——P2P 节点汇成网络，我的四个仓库作为区块散落其中、用真实 SHA-256 串成链，访客块现场挖矿后定格；之后可点击、方向键、拖拽、滚轮翻看各区块，按 Enter 进入（可随时跳过）。
- **进入后**：技术频道展开首屏、项目、关于与联系；其他三个频道（生活 / 学习 / 感悟）不播同质开场，直接进内容。
- **门扉索引**：随时可从导航或页脚唤出全屏「频道索引」（纯文字目录），在四个频道间切换；切换发生在主站内部，数字键 1–4 是快捷键。

## 技术栈

- React 19 + TypeScript（strict 模式）
- Vite（构建工具）
- 手写 CSS（CSS 变量设计系统，无 UI 框架）
- 标题字体走系统宋体栈，不引外部字体 CDN
- GitHub Actions → GitHub Pages（CI/CD 自动部署，构建前跑 lint + vitest）

## 本地开发

```bash
npm install      # 安装依赖
npm run dev      # 开发服务器（热更新）
npm test         # vitest：单测 + 组件测试（CI 门禁）
npm run build    # 构建生产产物到 dist/
npm run preview  # 本地预览构建产物
npm run lint     # oxlint 静态检查（含 jsx-a11y 规则）
```

## 目录结构

```
src/
├── components/     # 组件与核心逻辑
│   ├── Gate.tsx        # 技术频道开场：时间线、运镜、挖矿循环、翻看交互（不是安全门禁）
│   ├── network.ts      # 开场网络版面：区块位置、P2P 节点与连线（固定种子生成）
│   ├── chain.ts        # 区块数据（真实日期、预挖 nonce）与出块规则
│   ├── sha256.ts       # 手写同步 SHA-256（不依赖 crypto.subtle，http 下也能用）
│   ├── mine.worker.ts  # 挖矿 Web Worker（主线程有降级路径）
│   ├── Portal.tsx      # 全屏频道索引（门扉）
│   ├── Nav.tsx         # 顶部导航（频道切换 + 章节锚点）
│   ├── Hero.tsx        # 技术频道首屏
│   ├── Projects.tsx    # 项目展厅（三个展台 + 可交互试玩）
│   ├── CodePanel.tsx   # 代码面板（三路快排逐步演示）
│   ├── QuickTranslateDemo.tsx / ClaudeGuiDemo.tsx  # 两个项目的互动试玩
│   ├── ChannelHero.tsx # 生活/学习/感悟频道的首屏
│   ├── LifeView.tsx / StudyView.tsx / ThoughtsView.tsx  # 三个内容频道
│   ├── About.tsx       # 关于我 + 常用技术栈
│   └── Contact.tsx     # 联系方式 + 页脚（含重播开场）
├── data/           # 频道内容数据（channels / life / study / thoughts），改内容只动这里
├── assets/         # 项目截图与图片（webp）
├── test/           # vitest 前置 stub（matchMedia 等）
├── *.test.ts(x)    # 单测 + 组件测试，与被测文件同级
├── App.tsx         # 根组件：phase 状态机（gate → lifting → done）+ 频道切换 + 门扉
├── main.tsx        # 应用入口
└── index.css       # 全局样式 + 设计系统变量（色板、字体、按钮、链接、章节网格）
```

## 设计约定

- 暗场展厅风格：色板、作品环境光（`--hue-*`）、字体、按钮、链接、章节网格都在 `src/index.css`，新组件复用它们。
- 页面本身几乎不用颜色，颜色留给作品。
- 开场状态存在 sessionStorage 的 `dai.entered`，挖矿凭证存 `dai.receipt`，当前频道存 `dai.channel`。

## 部署

push 到 `main` 分支即自动触发 lint + test + build，全绿后部署到 GitHub Pages，无需手动操作。
部署配置见 `.github/workflows/deploy.yml`。
