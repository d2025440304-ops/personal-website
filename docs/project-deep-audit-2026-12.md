# 项目深挖审计报告（2026-12）

- **状态**：第一批修复已落地并全绿合入（`9d06432`：191 → 203 条测试），本报告同时作为后续批次的 backlog 清单。
- **方法**：六路并行深挖——主线逐行通读全部源码（约 12.8k 行 TS/TSX/CSS）+ 5 路专项审计（核心算法与挖矿、React 正确性、可访问性/移动端/SEO、测试盲区/工具链、安全/供应链），由独立模型终审 triage 后按「价值/风险比」分批执行。所有修复必须 `lint + test + build` 三绿。
- **独立验证排除项**（不修，有证据）：手写 SHA-256 对照 FIPS 180-4 与 Node crypto 全量一致（含 midstate 0–200 全长度边界、多字节、缓冲复用共 292 项压测 0 失败）；预挖四块 nonce 用 Node crypto 独立重算全部满足 16-bit PoW、prev 链自洽；三路快排演示的算法与 C 源码行号映射逐行核对无误；`npm audit` 0 漏洞；依赖锁定完好；无 XSS sink；`?space=` 参数有白名单。

## 第一批已修复（`9d06432`，12 主修 + 2 顺手，配套 12 项回归测试）

| 主题 | 修复 |
|---|---|
| 键盘陷阱 | 三个主题门（生活/学习/感悟）全局 Enter 监听加按钮目标守卫——焦点在底片/主线/句摘 chip 或「切换入口」上按 Enter 不再被劫持成掀幕 |
| 隐形可交互 | `.tgate__bar` 未就绪时 `visibility:hidden + pointer-events:none`，5 个透明按钮不再可被 Tab 命中/误触 |
| 语义结构 | Portal 门扉 `ul > li > button` 语义列表化（`role="listitem"` 曾覆盖按钮语义，读屏播报无名列表项）；按钮内块级元素改 span |
| 模态契约 | LifeView 放大层补齐：锁背景滚动、焦点移入关闭按钮、Tab 不逃逸、Esc 关闭、焦点归还触发卡片、短屏/大字号可滚动；Projects lightbox Tab 圈 |
| 焦点归还 | Portal 挂载即聚焦当前频道卡片；四个开场门收起后焦点落到 `<main>`（不再跌回 body）；快捷键提示不再对读屏隐藏 |
| 运行时自愈 | Gate 的 Worker 加 `onerror`：脚本加载/运行失败时终止并转入既有主线程降级挖矿，不再卡死在挖矿步（回归测试走完整 4s 时间线验证可带有效凭证离场） |
| 读数可信 | 挖矿 HUD 与 progress/won 消息中每个矿工的 hash 对齐其当前 nonce（此前败者展示的是上一个 nonce 的哈希，读数无法独立验证）；raceSync 同步对齐 |
| 状态回落 | QuickTranslateDemo 端点冷却到期后回落「待命」，不再永远显示「冷却跳过」 |
| 双循环 | 三个主题门 resize 重绘统一走 `kickDraw` 守卫，动画中不再叠加并行 rAF 循环 |
| 焦点指示 | `.qt__textarea` 键盘焦点由外层 `:focus-within` 描边承担（原 `outline:none` 吃掉焦点指示，WCAG 2.4.7 违规） |
| 进度可达 | StudyView 进度条补 `role="progressbar"` + `aria-valuenow/min/max`（原 aria-label 挂在 generic div 上被读屏忽略） |
| SEO/直达 | `?space=` 合法深链直接进入频道（并记为已入场），补 `<noscript>` 与 canonical；CI 权限最小化到 job 级 |
| 文案事实 | study 笔记「90 组边界测试」改为与 `sha256.test.ts` 一致的真实口径；ClaudeGuiDemo 演示文件名对齐真实仓库 `RaceProvider.swift`；全站日期/引号格式统一；favicon 从 Vite 默认紫闪电换为站内技术频道六边体几何（站本色板）；meta/og description 补「用 C」；README 全面更新（架构/目录树/测试命令/部署说明） |

**验证**：`oxlint` 0 警告 0 错误；`vitest` 203/203（新增 12 项回归：Worker 自愈 1、progress 一致性 2、主题门 Enter 守卫 ×3、Portal 结构 2、LifeView 模态契约 1、深链直达 2、QuickTranslateDemo 3）；`tsc -b && vite build` 绿，bundle gzip 仅 +0.3kB。

## Backlog（已评估、暂缓，按优先级）

1. **Gate 移动端触控精修**（touch-action 范围、双指 setPointerCapture、resize 仅宽度显著变化才重置镜头）——动核心交互，且无浏览器端回归覆盖，单独成批。
2. **对比度整改**——审计已给出 WCAG 定量计算（code__no 1.81:1、portal__hint 3.64:1、--line 边框 1.23:1 等 40+ 组合低于 AA），但暗场美学的透明度阈值需要设计评审后统一调整，不宜机械提亮。
3. **爬虫可索引性**——首访时主内容 `visibility:hidden + inert` 且无预渲染，Googlebot WRS 只索引门扉文案；已做深链直达 + noscript 缓解，根治需要构建期预渲染或 SSR，属架构级改动。
4. **og:image / twitter:card**——需要 1200×630 位图资产（现有截图 aspect 不符），先补了 canonical。
5. **A2 收窄**——Gate「任意键快进」收窄为 Space/Enter + Escape 离场，属交互口径变化，与设计确认后做。
6. **触控热区**（demo__mini-btn 28px 等低于 44px 自定标准）与 **safe-area 左右**（横屏灵动岛遮挡）——全站 CSS 微调 + 真机验证，单独成批。
7. **Actions SHA 固定**——5 个 action 的 commit SHA 已核验待用（checkout@v4=11d5960a…、setup-node@v4=49933ea5…、configure-pages@v5=983d7736…、upload-pages-artifact@v3=56afc609…、deploy-pages@v4=d6db9016…），写错会导致部署失败，单独一笔提交并盯一次部署。
8. **Nav/ClaudeGuiDemo 的 tablist** 降级为 group+aria-pressed，或补全 Tabs 模式——会动 Nav/App 测试断言，收益/成本权衡后定。
9. 分支级 CI（pull_request 触发 lint+test+build，当前只有 main 部署工作流）、挖矿总时长上限 + 页面隐藏暂停、Hero/ChannelHero 光场的 reduced-motion 门控、ClaudeGuiDemo 流式 aria-live 降噪、CodePanel 分区符号角标、零宽空格改 `<wbr>`、`.contact__receipt` 完整哈希对触屏可达。

## 审计过程备注

- 五路专项中两路（Claude、Devin 供应商）因配额耗尽未能交付，其负责面（React 正确性、测试盲区）由主线逐行补位完成；其余三路（Codex 核心算法、Gemini a11y/SEO、Copilot 安全供应链）与主线发现交叉印证了 Enter 劫持、nonce/hash 错位、README 过时等关键问题。
- 值得保留的高质量测试模式：用 Node crypto 独立重算不信任实现、走完真实时间线验证 Worker 故障自愈、模态焦点契约逐项断言。

## 整合后记（Integration Postscript）

审计批次（`9d06432` / `3ec1f68`，存于 `t3/project-deep-audit-1` 分支）完成后，另一条并行开发线在 `main` 上落地了大重构并持续迭代（冷昼立面视觉系统、Gate 成为万能开场、Portal 改为全屏文字索引、Playwright e2e 含 axe、robots/sitemap/404、渲染期错误兜底、剪贴板降级）。两条线在多个关键点上独立收敛：Gate Worker `onerror`/`onmessageerror` 自愈与 `startFallback` 抽取、Enter 按钮目标守卫、Portal 行按钮语义（ff21853，axe 验证 0 违规）、放大模态的锁滚动/焦点/归还（ff21853）、canonical 与 PR 校验（03b03d7）。

**本整合批次在最新 main 之上重新落地的独有增量**：
- 挖矿 `progress` / `won` 消息逐矿工 nonce-hash 对齐（读数可独立重算；顺带修复并行线免预哈希优化在极早期出块时未轮到矿工显示全零假哈希的边角），raceSync 返回前同样对齐
- QuickTranslateDemo 冷却到期回落「待命」（不再永远「冷却跳过」）
- LifeView 放大模态补 Tab 焦点圈（单控件模态，Tab 不逃到遮罩下的背景）
- Portal 索引层打开即聚焦初始频道行（对话框焦点契约，APG 实践）
- `?space=` 深链直达 + 记为已入场；开场收起后焦点归 `<main>`
- `noscript` 兜底；favicon 从 Vite 默认紫闪电换为站内几何（新冷调色板 `#070708` / `#8fb6d5`）
- CI 权限最小化到 job 级（build/PR 校验只 contents:read，Pages 写入与 OIDC 仅 deploy job）
- README 按新架构重写；新增回归测试：worker 读数一致性 ×2、冷却到期 ×1、模态契约 ×1、深链 ×2、索引聚焦 ×1

**随并行线演进而失效/被替代的审计项**：三主题门修复（组件已删）、StudyView 进度条 progressbar（进度条已删）、Portal ul>li>button（并行线用「去掉列表角色」的等价方案落地）、旧视觉系统的对比度数值（需对新冷调设计另行复核）、og:image 与模态可滚动（并行线已做）。

## 复审收尾（Recheck Closure）

总指挥对整合批次逐项复审通过（8/8），另提三条新发现，本轮全部落地：降级挖矿路径的读数同样按 Worker 协议对齐当前 nonce（`Gate.tsx` 快照前逐矿工重算，配套 Gate.fallback 一致性断言：每行 hash 可由该行 nonce 独立重算）；索引层选频道/直接进入后焦点交还 `<main>`（不跌回 body，配套 journey 全链路焦点断言）；CI concurrency group 按事件与 PR 号隔离（main 部署不再取消进行中的 PR 校验跑）。

## 后续清理记录

- **数据与测试清理（CLEAN/DATA）**：删除 `src/data/channels.ts` 中未再使用的 `en`、`gateTag` 字段，`src/data/study.ts` 中已不被 UI 消费的 `progress` 字段，以及已废除开场的死代码 `LIFE_GATE_FRAMES`（`src/data/life.ts`）和 `STUDY_GATE_GRAPH`（`src/data/study.ts`）；同步更新 `life.ts` / `study.ts` / `thoughts.ts` 注释及 `src/channels.test.ts`、`src/data.test.ts` 断言（221 → 219 条测试）。
- **内容口径与文档对齐**：`src/data/study.ts` 补齐两处滞后口径——学习主线 `ds-algorithms` 收敛为与 `Projects.tsx` 一致的保守范围（`C`、顺序表/堆/二叉树/常见排序，移除无法在本仓库验证的 `C99`、`红黑树旋转` 与复杂度曲线表述），`note-midstate` 修正遗留的「90 组边界测试」与「吞吐翻数倍」措辞，对齐 `src/sha256.test.ts` 实测（0–200 字节及前缀进位边界对照 Node `crypto`）；`README.md` 与 `AGENTS.md` 同步去除已不存在的 `@fontsource/noto-serif-sc` 和「鼠标跟随光场」描述，`.gitignore` 已确认覆盖 `coverage/`、`playwright-report/`、`test-results/`、`dist/`、`shots/`、`.taste-skill/`。
