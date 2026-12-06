# AGENTS.md

## 验证
- `npm run lint`（oxlint）
- `npm test`（vitest，单测 + 组件测试都在 `src/*.test.*`，纯逻辑用 Node crypto 当参照，组件走 jsdom）
- `npm run test:coverage`（覆盖率门禁；门禁值见 `vite.config.ts` 的 `coverage.thresholds`，`src/api/**` 与纯逻辑模块另有 glob 硬下限）
- `npm run build`（tsc -b + vite build）
- `npm run test:e2e`（Playwright 真实浏览器用例在 `e2e/*.spec.ts`，含 `@axe-core/playwright` 可访问性检查）
- `npm run server:test`（Go API；本地 PostgreSQL 集成测试需先建 `personal_website_test` 并设置 `TEST_DATABASE_URL`）
- `npm run server:coverage`（Go 门禁：`-race -shuffle=on` + 包级覆盖率下限；未配 `TEST_DATABASE_URL` 时会因为覆盖率掉到下限以下而失败，所以集成测试不可能靠 skip 蒙混过关）
- 修改 `src/data` 静态兜底内容后运行 `npm run seed:export`，并用 `src/content-seed.test.ts` 确认 seed 未漂移
- 本地创建/重置管理员用 `npm run server:create-admin`；不要把管理员密码写入仓库或前端环境变量

### 测试约定
- 测试只描述现有行为。发现产品缺陷先记下来单独修，不要为了让测试变绿去改产品代码，也不要把功能改动混进"补测试"的提交。
- Go 集成测试共用 `personal_website_test`：`httpapi` 与 `store` 两个包会并行初始化（DROP + migrate + seed），必须用 `pg_advisory_lock(72727272)` 串起来，新用例沿用 `integrationPool` / `integrationStore`。
- 稳定优先：组件测试不依赖固定帧数或真实等待上限，重 CPU 用例的超时在 `vite.config.ts` 统一放宽，不要在单个用例里用 `sleep` 换绿。

## 部署
- push 到 `main` 即由 GitHub Actions 部署到 GitHub Pages（自定义域名 dbexy.me）。
- 用户偏好：改完验证通过后直接提交并 push，否则线上不会更新。

## 设计约定
- 当前视觉方向是「冷昼立面 / 黑场档案」：纯黑 `#070708`、纸白、冷蓝信号色 `#8fb6d5`；硬边细线、真实图像、克制排版，不用玻璃卡片、彩色光晕、金属渐变字或四频道彩虹 hue。
- 首屏 `Hero.tsx` 使用 `src/assets/rooftop-sky.webp` 的竖切片平铺展开动画；`App.tsx` 的黑场白鸽过渡使用 `src/assets/void-doves.webp`；头像使用 `src/assets/avatar.webp`（已裁掉左下角标志）。
- 桌面端是满屏图像首屏；移动端是上图下文，不做桌面构图的简单缩放。导航在移动端拆成顶部 Logo/索引与底部四频道栏。
- 首次访问只保留技术频道 `Gate.tsx` 的 P2P/SHA-256 区块门；生活/学习/感悟旧 Canvas 开场已废除。Portal 是纯文字频道索引层，频道切换用短促快门动画。
- 标题使用系统中文宋体栈，不再引入 `@fontsource/noto-serif-sc`；不要恢复大体积字体分片 CSS。

## 后端内容边界
- `server/` 目前是 Go + PostgreSQL 的公开内容 API 与管理后台（阶段 0+1+2+3）；前台优先运行时读取 API，失败时必须回退 `STATIC_SITE_CONTENT`，不允许因后端未部署而白屏。后台编辑必须先写草稿，只有 publish 才能改变公开快照。
- CMS 只管结构化内容和图片；布局、互动演示、动画和视觉系统仍由代码控制，不要把任意 HTML/JS 当成内容入库。
- 前端只能配置公开 API 地址（`VITE_API_BASE_URL`）；任何数据库、对象存储或管理员写入密钥都不得进入 Vite bundle。

## Go API / 媒体
- 本地开发统一用 `localhost` 访问前端与 API，不要混用 `127.0.0.1`，否则 `SameSite=Lax` 登录 Cookie 不会随跨站 fetch 发送。
- 媒体上传统一转 WebP；本地开发文件在 `server/data/media`，该目录已 gitignore。生产对象存储密钥只允许出现在 Go 服务环境变量中，禁止放入 `VITE_` 变量或前端代码。
