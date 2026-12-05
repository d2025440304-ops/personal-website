# personal-website

个人独立网站，基于 React + TypeScript + Vite，通过 GitHub Actions 自动部署到 GitHub Pages。首次进入是一段全屏开场动画：P2P 节点从四面八方汇成网络，四个仓库作为区块散落其中、用真实 SHA-256 串成链，访客块由 Web Worker 现场竞争挖矿后定格；之后可点击、方向键、拖拽、滚轮翻看各区块，按 Enter 进入（可随时跳过）。进入后是「冷昼立面 / 黑场档案」风格的主站（楼顶竖切片展开首屏、黑场白鸽过渡与项目档案），可通过导航随时互切生活 / 学习 / 技术 / 感悟四个频道，或唤出全屏纯文字频道索引（数字键 1–4 快速切换）。

**在线地址**：https://dbexy.me/（仓库绑定了自定义域名，`github.io` 地址会 301 重定向到这里；若未来解绑自定义域名，需同步把 `vite.config.ts` 的 `base` 改回 `'/personal-website/'`，否则静态资源会 404）

## 技术栈

- React 19 + TypeScript（Vite 构建，strict 模式）
- 手写 CSS（「冷昼立面 / 黑场档案」设计系统，无 UI 框架；纯黑 `#070708`、纸白与冷蓝信号色 `#8fb6d5`，色板与版式在 `src/index.css`）
- 系统字体栈（标题使用系统中文宋体栈 `Songti SC` / `Noto Serif CJK SC` / `Source Han Serif SC` / `SimSun`，正文使用系统无衬线体，不引入 `@fontsource/noto-serif-sc` 大体积分片字体或 Google Fonts）
- 开场挖矿：手写同步 SHA-256（不依赖 crypto.subtle，http 下也能用）+ midstate 零分配 + Web Worker，Worker 出错自动降级主线程
- vitest（单元 + 组件测试）+ Playwright（真实浏览器 e2e，含 @axe-core 可访问性检查）+ oxlint（静态检查）
- SEO 基建：robots.txt / sitemap.xml / 自定义 404 / canonical，随 `public/` 直接发布
- GitHub Actions → GitHub Pages（push 到 main 部署，PR 上跑同一套校验不部署；权限按 job 最小化）
- Go 1.27 + PostgreSQL（`server/`：公开内容 API + 管理员内容后台；前端优先读 API，失败时回退静态内容）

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

## Go 内容 API 与管理后台（阶段 0+1+2+3）

`server/` 是 Go 后端：公开只读内容 API 已接入前端；阶段 2 加入管理员登录、Session/CSRF、内容草稿/发布/下架、版本恢复和 `?admin=1` 最小管理后台；阶段 3 加入图片上传、统一 WebP 处理、媒体库和本地/S3 兼容对象存储适配。当前闭环是：数据库 seed 收录现有内容 → API 按频道返回公开快照 → 前端运行时校验并替换静态兜底内容；后台编辑先写草稿，只有点击「发布」才会改变公开页。

```bash
# 首次本地准备（macOS/Homebrew）
brew install go postgresql
brew services start postgresql@19   # 或按 brew info postgresql@19 用 pg_ctl 手动启动
/opt/homebrew/opt/postgresql@19/bin/createdb personal_website_dev
/opt/homebrew/opt/postgresql@19/bin/createdb personal_website_test

# 前端读取本地 API；.env.local 已被 gitignore，不要提交真实环境配置
cp .env.example .env.local

npm run server:dev     # 启动 Go API（默认 :8080，启动时自动 migration + 空库 seed）
npm run server:create-admin  # 创建或重置本地管理员；密码交互隐藏输入，不进 shell history
npm run dev            # 另开终端启动前端
npm run server:test    # Go 单元测试；设置 TEST_DATABASE_URL 后包含 PostgreSQL 集成测试
npm run seed:export    # src/data 静态兜底内容变更后，重新导出数据库 seed
```

后台入口：`http://localhost:5173/?admin=1`；技术频道首屏头像也可点击展开「本人登录」入口。本地开发请统一使用 `localhost` 访问前端和 API，不要混用 `127.0.0.1`；浏览器会把二者视作不同 site，`SameSite=Lax` 的登录 Cookie 不会跟随跨站 fetch 发送。第一版后台采用「元数据表单 + 结构化 JSON 编辑器」，不做富文本；后端仍会重新校验内容 schema、slug 与内部 `id/key` 一致性、每频道唯一 hero、CSRF 和 Session。媒体库可上传 JPEG/PNG/静态 WebP，服务端校验 magic bytes、解码图片、按 EXIF 转正、限制尺寸并统一重编码为 WebP；生活切片可写入顶层 `image` 字段，项目档案可写入 `shot.src/alt/width/height`。写入按钮只修改 JSON 编辑器，仍需保存草稿并发布才会公开。留言审核仍未实现。

Go 服务主要环境变量：

```bash
DATABASE_URL='postgres://localhost:5432/personal_website_dev?sslmode=disable'
APP_ADDR=':8080'
APP_ENV=development                 # 生产必须设为 production；未知值会拒绝启动
APP_ALLOWED_ORIGINS='http://localhost:5173,http://localhost:4173,https://dbexy.me'
APP_SECURE_COOKIES=false   # 生产 HTTPS 必须为 true；APP_ENV=production 时若为 false 会拒绝启动
APP_AUTO_MIGRATE=true
APP_AUTO_SEED=true
TEST_DATABASE_URL='postgres://localhost:5432/personal_website_test?sslmode=disable'

# 媒体存储
MEDIA_BACKEND=local                         # local 或 s3
MEDIA_LOCAL_DIR=./data/media                # local：API 通过 /media/... 只读公开
MEDIA_PUBLIC_BASE_URL=http://localhost:8080/media  # local；s3/R2 改成公开 bucket 或 CDN 前缀
# s3/R2 时还必须配置：
S3_ENDPOINT=''                              # AWS 可留空；R2/兼容服务填 endpoint
S3_REGION=auto
S3_BUCKET=''
S3_ACCESS_KEY_ID=''
S3_SECRET_ACCESS_KEY=''
# 例：MEDIA_PUBLIC_BASE_URL='https://cdn.example.com/media'
```

本地集成测试需要：

```bash
TEST_DATABASE_URL='postgres://localhost:5432/personal_website_test?sslmode=disable' npm run server:test
```

注意：`VITE_API_BASE_URL` 只应指向公开 API 地址；前端 bundle 里不能放任何写入密钥。后端未部署或 API 故障时，网站仍会显示静态兜底内容，不会白屏。

媒体处理边界：单张上传最大 10 MiB，源图最大 8000×8000 且不超过 4000 万像素，输出最长边 2400px；动画 WebP 会被拒绝。处理后的文件以内容 SHA-256 作为对象 key，重复上传同一结果会复用已有媒体资产。删除图片前，后端会检查当前公开快照、未发布草稿和历史 revision；任何引用存在都会返回 409，避免恢复旧版本后出现破图。本地 `server/data/` 已 gitignore。使用 S3/R2 时，对象写入密钥只留在 Go 服务环境变量中；图片公开读取应由 bucket policy 或 CDN 配置完成，不要把对象存储密钥放进 `VITE_` 变量或前端代码。

## 生产部署（Railway + Cloudflare R2）

前端仍由 GitHub Pages 发布；Go API 用 `server/Dockerfile` 部署到 Railway，图片存 Cloudflare R2。API 必须绑定在 `dbexy.me` 的子域名（`api.dbexy.me`）：登录 Cookie 是 `SameSite=Lax`，若直接用 `*.up.railway.app` 会变成跨站，后台无法保持登录。

1. **R2**：建 bucket（如 `dbexy-media`）→ 绑定自定义域 `media.dbexy.me` 公开读 → 创建仅限该 bucket 的 「Object Read & Write」 API Token。
2. **Railway**：New Project → Deploy from GitHub repo，服务 Root Directory 设为 `/server`（自动读取 `server/railway.toml`，健康检查 `/readyz`）；再 Add → PostgreSQL。
3. **API 服务变量**（`APP_ENV=production`、`APP_SECURE_COOKIES=true`、`APP_TRUST_PROXY_HEADERS=true`、`MEDIA_BACKEND=s3` 已在镜像内默认）：
   ```bash
   DATABASE_URL=${{Postgres.DATABASE_URL}}
   APP_ALLOWED_ORIGINS=https://dbexy.me
   MEDIA_PUBLIC_BASE_URL=https://media.dbexy.me
   S3_ENDPOINT=https://<account_id>.r2.cloudflarestorage.com
   S3_REGION=auto
   S3_BUCKET=dbexy-media
   S3_ACCESS_KEY_ID=...
   S3_SECRET_ACCESS_KEY=...
   ```
   监听端口自动读取 Railway 注入的 `PORT`；只有确定所有流量都经过会追加 `X-Forwarded-For` 的可信代理时才开启 `APP_TRUST_PROXY_HEADERS`。
4. **域名**：Railway Settings → Networking → Custom Domain 填 `api.dbexy.me`，按提示在 DNS 加 CNAME。
5. **管理员**：用 Railway Postgres 的公网连接串在本机创建（密码交互隐藏输入）：`DATABASE_URL='<DATABASE_PUBLIC_URL>' npm run server:create-admin`。
6. **前端接入**：GitHub 仓库 Settings → Secrets and variables → Actions → **Variables** 新增 `VITE_API_BASE_URL=https://api.dbexy.me`，重新运行部署工作流。未配置时前端继续使用静态兜底。
7. **验证**：`curl https://api.dbexy.me/readyz` 返回 `{"ok":true}`；打开 `https://dbexy.me/?admin=1` 登录、上传一张图、保存草稿并发布，刷新公开页确认内容更新。

## 测试

- **独立参照**（`src/*.test.ts`）：SHA-256 / 哈希链 / midstate 前缀哈希器 / 挖矿 Worker 全部用 Node `crypto` 重算对照，不信任实现本身；progress / won 消息要求每个矿工的 hash 与其当前 nonce 逐格对齐、可独立验证；预挖区块 nonce 逐一验证满足 16-bit 目标；Worker 出错自愈走完整时间线验证。
- **交互契约**（`src/*.test.tsx`）：App 状态机（gate → lifting → done）与 `?space=` 深链直达、Nav / Contact / Gate / Portal / Projects、放大模态的焦点契约（锁滚动 / 焦点入内 / Tab 圈 / Esc / 焦点归还）、全链路旅程（真实组件无 mock）、三路快排演示、频道视图渲染与筛选、四路竞速演示的冷却与恢复、剪贴板失败不谎报。
- **真实浏览器**（`e2e/*.spec.ts`）：journey / channels / a11y（axe-core 零违规）/ visual 四份 spec。

## 目录结构

```
src/
├── components/     # 各板块，一个板块一个组件
│   ├── Gate.tsx        # 全屏开场：时间线、运镜、挖矿编排、翻看交互（仅技术频道首次访问触发，不是安全门禁）
│   ├── Portal.tsx      # 全屏频道索引（纯文字目录，数字键 1–4 快速切换）
│   ├── mine.worker.ts  # 挖矿 Web Worker（SHA-256 离线计算，零分配）
│   ├── chain.ts        # 区块数据（真实日期、预挖 nonce）与出块规则
│   ├── sha256.ts       # 手写同步 SHA-256 + midstate 前缀哈希器
│   ├── network.ts      # 开场网络版面：区块位置、P2P 节点与连线
│   ├── clipboard.ts    # 剪贴板写入（含降级路径，失败不谎报成功）
│   ├── ErrorBoundary.tsx # 渲染期异常兜底组件
│   ├── Nav.tsx         # 响应式导航（桌面顶部频道互切 + 章节锚点 + 索引入口；移动端拆分为顶部 Logo/索引与底部四频道栏）
│   ├── Hero.tsx        # 技术频道首屏（rooftop-sky.webp 竖切片展开 + 头像，桌面满屏 / 移动端上图下文）
│   ├── ChannelHero.tsx # 其余频道共用首屏（生活用黑场白鸽、感悟用现场颗粒、学习纯排版）
│   ├── LifeView.tsx / StudyView.tsx / ThoughtsView.tsx  # 三个频道的内容空间
│   ├── Projects.tsx    # 项目档案（三段展台、3D 倾角、lightbox、试玩切换）
│   ├── CodePanel.tsx   # 三路快排交互演示（展示仓库真实源码片段）
│   ├── ClaudeGuiDemo.tsx / QuickTranslateDemo.tsx      # 两个可交互项目演示
│   ├── About.tsx       # 关于我
│   └── Contact.tsx     # 联系方式 + 页脚（含访客区块凭证回连）
├── data/           # 四频道静态兜底内容（channels/life/study/thoughts/projects；API 不可用时使用）
├── assets/         # 截图与图像素材（webp：rooftop-sky、void-doves、live-frame、avatar 与项目截图）
├── App.tsx          # 根组件：开场/频道切换状态机、快门切换过渡、黑场白鸽过渡、?space= 深链处理
├── main.tsx         # 应用入口，挂载根节点与渲染期错误兜底
└── index.css        # 全局样式 + 设计系统变量

e2e/                # Playwright 真实浏览器用例（journey/channels/a11y/visual）
server/              # Go 内容 API 与管理接口（cmd/api、internal/auth/config/httpapi/media/store、migration 与 seed）
scripts/             # 内容 seed 导出等本地工具
public/             # CNAME、favicon、robots.txt、sitemap.xml、404.html、og 图与稳定图片路径
```

## 部署

push 到 `main` 分支即自动触发构建部署（`npm test` 不通过不会上线），无需手动操作；PR 上跑同一套校验但不会部署。部署配置见 `.github/workflows/deploy.yml`：`build` job 只读仓库内容，Pages 写入与 OIDC 权限仅授予 `deploy` job。

注意：当前已绑定自定义域名 `dbexy.me`，`vite.config.ts` 中的 `base` 必须保持为 `'/'`；`public/CNAME` 会随构建产物一起发布。
