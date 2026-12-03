# personal-website

个人独立网站，基于 React + TypeScript + Vite，通过 GitHub Actions 自动部署到 GitHub Pages。首次进入是一段全屏开场动画：P2P 节点从四面八方汇成网络，四个仓库作为区块散落其中、用真实 SHA-256 串成链，访客块由 Web Worker 现场竞争挖矿后定格；之后可点击、方向键、拖拽、滚轮翻看各区块，按 Enter 进入（可随时跳过）。进入后是黑场白鸽过渡与项目档案，顶部导航随时互切生活 / 学习 / 技术 / 感悟四个频道，或唤出全屏频道索引（数字键 1–4 快速切换）。

**在线地址**：https://dbexy.me/（仓库绑定了自定义域名，`github.io` 地址会 301 重定向到这里；若未来解绑自定义域名，需同步把 `vite.config.ts` 的 `base` 改回 `'/personal-website/'`，否则静态资源会 404）

## 技术栈

- React 19 + TypeScript（Vite 构建，strict 模式）
- 手写 CSS（CSS 变量设计系统，无 UI 框架；色板与版式在 `src/index.css`）
- 标题用系统中文宋体栈（`Songti SC` / `Noto Serif CJK SC` …），不打包字体：Vitest 与首屏都省掉几百 KB 的字体分片
- 开场挖矿：手写同步 SHA-256（不依赖 crypto.subtle，http 下也能用）+ midstate 零分配 + Web Worker，Worker 出错自动降级主线程
- vitest（单元 + 组件测试）+ Playwright（真实浏览器 e2e，含 @axe-core 可访问性检查）+ oxlint（静态检查）
- SEO 基建：robots.txt / sitemap.xml / 自定义 404 / canonical，随 `public/` 直接发布
- GitHub Actions → GitHub Pages（push 到 main 部署，PR 上跑同一套校验不部署；权限按 job 最小化）

## 本地开发

```bash
npm install    # 安装依赖
npm run dev    # 开发服务器（热更新）
npm test       # vitest：单元 + 组件测试（改动后必跑）
npm run lint   # oxlint 静态检查
npm run build  # 构建生产产物到 dist/
npm run preview # 本地预览构建产物

npm run test:e2e    # Playwright 真实浏览器用例（首次需 npx playwright install）
npm run test:visual # 视觉回归用例
```

## 测试

- **独立参照**（`src/*.test.ts`）：SHA-256 / 哈希链 / midstate 前缀哈希器 / 挖矿 Worker 全部用 Node `crypto` 重算对照，不信任实现本身；progress / won 消息要求每个矿工的 hash 与其当前 nonce 逐格对齐、可独立验证；预挖区块 nonce 逐一验证满足 16-bit 目标；Worker 出错自愈走完整时间线验证。
- **交互契约**（`src/*.test.tsx`）：App 状态机（gate → lifting → done）与 `?space=` 深链直达、Nav / Contact / Gate / Portal / Projects、放大模态的焦点契约（锁滚动 / 焦点入内 / Tab 圈 / Esc / 焦点归还）、全链路旅程（真实组件无 mock）、三路快排演示、频道视图渲染与筛选、四路竞速演示的冷却与恢复、剪贴板失败不谎报。
- **设计约定**（`src/tokens.test.ts`）：三个文字令牌 ≥ 4.5:1、两个控件边框令牌 ≥ 3:1，并禁止任何组件再用低透明度的墨色当文字色。
- **真实浏览器**（`e2e/*.spec.ts`）：journey / channels / a11y（axe-core 零违规）/ visual 四份 spec。

## 目录结构

```
src/
├── components/     # 各板块，一个板块一个组件
│   ├── Gate.tsx        # 全屏开场：时间线、运镜、挖矿编排、翻看交互（不是安全门禁）
│   ├── Portal.tsx      # 全屏频道索引（纯文字目录，数字键 1–4 快速切换）
│   ├── mine.worker.ts  # 挖矿 Web Worker（SHA-256 离线计算，零分配）
│   ├── chain.ts        # 区块数据（真实日期、预挖 nonce）与出块规则
│   ├── sha256.ts       # 手写同步 SHA-256 + midstate 前缀哈希器
│   ├── network.ts      # 开场网络版面：区块位置、P2P 节点与连线
│   ├── clipboard.ts    # 剪贴板写入（含降级路径，失败不谎报成功）
│   ├── Nav.tsx         # 顶部导航（频道互切 + 章节锚点 + 索引入口）
│   ├── Hero.tsx        # 技术频道首屏（竖切片铺展 + 黑场白鸽过渡）
│   ├── ChannelHero.tsx # 其余频道共用首屏
│   ├── LifeView.tsx / StudyView.tsx / ThoughtsView.tsx  # 三个频道的内容空间
│   ├── Projects.tsx    # 项目档案（三段展台、环境光、lightbox、试玩切换）
│   ├── CodePanel.tsx   # 三路快排交互演示（展示仓库真实源码片段）
│   ├── ClaudeGuiDemo.tsx / QuickTranslateDemo.tsx      # 两个可交互项目演示
│   ├── About.tsx       # 关于我
│   └── Contact.tsx     # 联系方式 + 页脚（含访客区块凭证回连）
├── data/           # 四频道内容数据（channels/life/study/thoughts，改文案直接编辑数组）
├── assets/         # 截图与图像素材（webp）
├── App.tsx          # 根组件：开场/频道切换状态机、黑场白鸽过渡、?space= 深链处理
├── main.tsx         # 应用入口，引入字体与渲染期错误兜底
└── index.css        # 全局样式 + 设计系统变量

e2e/                # Playwright 真实浏览器用例（journey/channels/a11y/visual）
public/             # CNAME、favicon、robots.txt、sitemap.xml、404.html、images/ 下的静态图
```

## 部署

push 到 `main` 分支即自动触发构建部署（`npm run test:coverage` 不过阈值不会上线），无需手动操作；PR 上跑同一套校验但不会部署。部署配置见 `.github/workflows/deploy.yml`：

- `build`：lint → 覆盖率测试 → build，只读仓库内容；按 `ref` 分组且可取消
- `e2e`：Playwright（非阻塞，先观察挖矿这类 CPU 密集用例的稳定性）
- `deploy`：单独占用 `pages` 且 `cancel-in-progress: false`，PR 的 build 不会把 main 正在进行的部署打断；Pages 写入与 OIDC 权限只在这里授予

Actions 与 npm 依赖由 `.github/dependabot.yml` 每周自动提 PR。

注意：当前已绑定自定义域名 `dbexy.me`，`vite.config.ts` 中的 `base` 必须保持为 `'/'`；`public/CNAME` 会随构建产物一起发布。
