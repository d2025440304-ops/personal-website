# personal-website

个人独立网站，基于 React + TypeScript + Vite，通过 GitHub Actions 自动部署到 GitHub Pages。入口是一段全屏开场动画：一条真实的 SHA-256 哈希链，前四块是我的仓库（按首次提交日期），第五块由访客现场挖矿，按 Enter 确认后幕布沿链裂开（可随时跳过），进入后展示项目、关于和联系方式。

**在线地址**：https://dbexy.me/（备用：https://d2025440304-ops.github.io/personal-website/）

## 技术栈

- React 19 + TypeScript
- Vite（构建工具）
- 手写 CSS（CSS 变量设计系统，无 UI 框架）
- 思源宋体（@fontsource/noto-serif-sc，随站点自托管，不依赖 Google Fonts）
- GitHub Actions → GitHub Pages（CI/CD 自动部署）

## 本地开发

```bash
npm install    # 安装依赖
npm run dev    # 开发服务器（热更新）
npm run build  # 构建生产产物到 dist/
npm run preview  # 本地预览构建产物
npm run lint   # oxlint 静态检查
```

## 目录结构

```
src/
├── components/     # 各页面板块，一个板块一个组件
│   ├── Gate.tsx        # 开场动画：哈希链的时间线、挖矿循环与画面（不是安全门禁）
│   ├── chain.ts        # 区块数据（真实日期、预挖 nonce）与出块规则
│   ├── sha256.ts       # 手写同步 SHA-256（不依赖 crypto.subtle，http 下也能用）
│   ├── Nav.tsx         # 顶部导航
│   ├── Hero.tsx        # 首屏
│   ├── Projects.tsx    # 项目展厅（三个展台，带环境光与滚动亮起）
│   ├── CodePanel.tsx   # 代码面板（展示仓库里的真实源码片段）
│   ├── About.tsx       # 关于我 + 语言/工具/在学
│   └── Contact.tsx     # 联系方式 + 页脚
├── assets/         # 项目截图（webp）
├── App.tsx         # 根组件，控制登录门与主页切换
├── App.css         # 主页容器
├── main.tsx        # 应用入口，引入字体
└── index.css       # 全局样式 + 设计系统变量（色板、字体、按钮、链接、章节网格）
```

## 部署

push 到 `main` 分支即自动触发构建部署，无需手动操作。
部署配置见 `.github/workflows/deploy.yml`。

注意：当前已绑定自定义域名 `dbexy.me`，`vite.config.ts` 中的 `base` 必须保持为 `'/'`；`public/CNAME` 会随构建产物一起发布。若未来退回 GitHub Pages 项目子路径，需把 `base` 改回 `'/personal-website/'`。
