# personal-website

个人独立网站，基于 React + TypeScript + Vite，通过 GitHub Actions 自动部署到 GitHub Pages。入口是四选一门户（生活 / 学习 / 技术 / 感悟）：选中一扇门后播放该频道的专属开场动画，其中技术频道是一段全屏 SHA-256 哈希链挖矿——P2P 节点从四面八方汇成网络，四个仓库作为区块散落其间、用真实哈希串成链，访客块由 Web Worker 现场竞争挖矿后定格；之后可点击、方向键、拖拽、滚轮翻看各区块，按 Enter 进入（可随时跳过）。进入后是项目展台、关于和联系方式，其余三个频道各有独立的 Canvas 开场与内容空间。

**在线地址**：https://dbexy.me/（仓库绑定了自定义域名，`github.io` 地址会 301 重定向到这里；若未来解绑自定义域名，需同步把 `vite.config.ts` 的 `base` 改回 `'/personal-website/'`，否则静态资源会 404）

## 技术栈

- React 19 + TypeScript（Vite 构建）
- 手写 CSS（CSS 变量设计系统，无 UI 框架；色板、`--hue-*` 环境光、按钮、章节网格都在 `src/index.css`）
- 思源宋体（`@fontsource/noto-serif-sc`，随站点自托管按 unicode-range 分片，不依赖 Google Fonts）
- 开场挖矿：手写同步 SHA-256（不依赖 crypto.subtle，http 下也能用）+ midstate 零分配 + Web Worker
- vitest（单元 + 组件测试）+ oxlint（静态检查）
- GitHub Actions → GitHub Pages（CI/CD 自动部署，权限按 job 最小化）

## 本地开发

```bash
npm install    # 安装依赖
npm run dev    # 开发服务器（热更新）
npm test       # vitest：单元 + 组件测试（改动后必跑）
npm run lint   # oxlint 静态检查
npm run build  # 构建生产产物到 dist/
npm run preview  # 本地预览构建产物
```

## 测试

测试与源码同层（`src/*.test.*`，共 15 个文件），`npm test` 全绿是提交与部署的前置条件：

- **独立参照**：SHA-256 / 哈希链 / midstate 前缀哈希器 / 挖矿 Worker 全部用 Node `crypto` 重算对照，不信任实现本身；预挖区块的 nonce 也逐一验证满足 16-bit 目标。
- **交互契约**：App 状态机（portal → gate → lifting → done）、Nav/Contact/Gate/Portal、三个主题门、Projects lightbox、三路快排演示、频道视图的渲染与筛选均有断言。
- **回归锁**：Worker 出错自愈、progress 消息 nonce/hash 一致性、模态焦点契约、深链直达、端点冷却回落等行为由专项用例锁定。

## 目录结构

```
src/
├── components/     # 各板块，一个板块一个组件
│   ├── Gate.tsx        # 技术频道开场：时间线、运镜、挖矿编排、翻看交互（不是安全门禁）
│   ├── LifeGate.tsx    # 「生活」开场：暗室胶片时间流与快门定格
│   ├── StudyGate.tsx   # 「学习」开场：知识脉络点亮
│   ├── ThoughtsGate.tsx# 「感悟」开场：光波涟漪凝聚
│   ├── Portal.tsx      # 四选一入口门扉
│   ├── mine.worker.ts  # 挖矿 Web Worker（SHA-256 离线计算，零分配）
│   ├── chain.ts        # 区块数据（真实日期、预挖 nonce）与出块规则
│   ├── sha256.ts       # 手写同步 SHA-256 + midstate 前缀哈希器
│   ├── network.ts      # 开场网络版面：区块位置、P2P 节点与连线（随机种子生成）
│   ├── Nav.tsx         # 顶部导航（频道互切 + 章节锚点 + 门扉入口）
│   ├── Hero.tsx        # 技术频道首屏（鼠标跟随光场）
│   ├── ChannelHero.tsx # 其余频道共用首屏
│   ├── LifeView.tsx / StudyView.tsx / ThoughtsView.tsx  # 三个频道的内容空间
│   ├── Projects.tsx    # 项目展厅（三个展台、环境光、lightbox、试玩切换）
│   ├── CodePanel.tsx   # 三路快排交互演示（展示仓库真实源码片段）
│   ├── ClaudeGuiDemo.tsx / QuickTranslateDemo.tsx      # 两个可交互项目演示
│   ├── About.tsx       # 关于我
│   └── Contact.tsx    # 联系方式 + 页脚（含访客区块凭证回连）
├── data/           # 四频道内容数据（channels/life/study/thoughts，改文案直接编辑数组）
├── assets/         # 项目截图（webp）
├── App.tsx          # 根组件：门户/开场/频道空间的状态机与深链（?space=）处理
├── App.css          # 主页容器
├── main.tsx         # 应用入口，引入字体
└── index.css        # 全局样式 + 设计系统变量
```

## 部署

push 到 `main` 分支即自动触发构建部署（`npm test` 不通过不会上线），无需手动操作。部署配置见 `.github/workflows/deploy.yml`：`build` job 只读仓库内容，Pages 写入与 OIDC 权限仅授予 `deploy` job。

注意：当前已绑定自定义域名 `dbexy.me`，`vite.config.ts` 中的 `base` 必须保持为 `'/'`；`public/CNAME` 会随构建产物一起发布。
