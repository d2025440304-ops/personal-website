# personal-website

个人独立网站，基于 React + TypeScript + Vite，通过 GitHub Actions 自动部署到 GitHub Pages。入口是模拟 SSH 登录门，进入后展示关于、技能、项目和联系方式。

**在线地址**：https://dbexy.me/（备用：https://d2025440304-ops.github.io/personal-website/）

## 技术栈

- React 19 + TypeScript
- Vite（构建工具）
- 手写 CSS（CSS 变量设计系统，无 UI 框架）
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
│   ├── Gate.tsx        # 入场终端（仪式性登录，不是安全门禁）
│   ├── Nav.tsx         # 顶部导航
│   ├── Hero.tsx        # 首屏
│   ├── About.tsx       # 关于我
│   ├── Skills.tsx      # 技能树
│   ├── Projects.tsx    # 项目卡片
│   └── Contact.tsx     # 联系方式 + 页脚
├── App.tsx         # 根组件，控制登录门与主页切换
├── App.css         # 主页浅色设计系统变量
├── main.tsx        # 应用入口
└── index.css       # 全局样式 + 登录门深色变量
```

## 部署

push 到 `main` 分支即自动触发构建部署，无需手动操作。
部署配置见 `.github/workflows/deploy.yml`。

注意：当前已绑定自定义域名 `dbexy.me`，`vite.config.ts` 中的 `base` 必须保持为 `'/'`；`public/CNAME` 会随构建产物一起发布。若未来退回 GitHub Pages 项目子路径，需把 `base` 改回 `'/personal-website/'`。
