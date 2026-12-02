# 文案改进计划（Copy Improvement Plan）

- **状态**：已实施并验证完成
- **范围**：纯文案与 `<meta>` 改动，不碰任何代码逻辑、样式与组件结构
- **审查日期**：本次审查覆盖 `index.html`、`src/components/` 下全部面向用户的字符串（Hero / Nav / Projects / About / Contact / Gate / CodePanel / ClaudeGuiDemo / QuickTranslateDemo）

---

## 1. 背景与目标

对全站文案做了一次逐句审查。总体评价：文案克制、具体、不说空话，事实性声明大多经得起查（见 §2）。本计划要解决的问题集中在三处：

1. **中英文一致性**：Gate 开场终端里混入了整句英文，与中文界面割裂；
2. **表述歧义/冗余**：Hero 标题"从 C 手写"有歧义、个别名量词冗余、Projects/About 存在重复；
3. **少数事实性数字口径不清**：「71 个单元测试」与仓库当前实际不符，需要你确认口径。

改动原则：

- 事实性数字（仓库数、测试数、端点数、冷却秒数）必须与仓库真实状态一致，或干脆去数字化；
- 技术名词（hash / prev / nonce / miner / H/s / bits / diff / SQLite）保留英文，但**整句**要用中文；
- 涉及测试断言的文案一律不动（`进入主页`、`直接进入`、`重看开场`、`写邮件`、`复制邮箱/已复制邮箱`、`GitHub @d2025440304-ops`、导航 `项目/关于/联系`、logo `Dai` 等，`*.test.tsx` 中有断言）。

## 2. 已核验的事实（改动时以此为准）

| 声明 | 核验方式 | 结论 |
|---|---|---|
| Hero lede「十一个公开仓库」 | `api.github.com/users/d2025440304-ops` → `public_repos = 11` | ✅ 准确，保留 |
| CodePanel 源码为 `Sort.c` 第 264–288 行 | `raw.githubusercontent.com/.../C_Data_Structures/7.Sort/Sort.c` 逐行比对 | ✅ 分毫不差，保留 |
| 「四个翻译端点同时请求，谁先成功用谁；冷却 60 秒」 | 仓库 `RaceProvider.swift`（并发竞速 + `cooldown: .seconds(60)`），`TranslationService.makeDefaultProvider` = `RaceProvider([Ldfy, Google, GoogleMobile, MyMemory])` | ✅ 机制与"四个"数量属实 |
| 「71 个单元测试覆盖」 | `QuickTranslateTests/*.swift` 实测 **82 个 `@Test`、150 条 `#expect`** | ⚠️ 数字不符，见 Q1 |
| demo 端点名 DeepL / Google / Youdao / Microsoft | 真实 provider 链是 **ldfy / google / google-mobile / mymemory** | ⚠️ 名字是示意，见 Q2 |
| Claude Code GUI「节流写 SQLite、崩溃不丢」 | 仓库存在 `electron/integration/agent-persistence.ts` + 配套测试 | ✅ 机制属实 |
| Gate「连接 N 个节点」「4 个矿工」 | `network.ts`：`peerCount` 64（桌面）/ 44（移动），`MINER_COUNT = 4` | ✅ 准确 |

## 3. 改动清单

### P0 —— 一致性修复（优先实施）

| ID | 位置 | 当前文案 | 建议文案 | 理由 |
|---|---|---|---|---|
| P0-1 | `src/components/Hero.tsx:12` `TITLE_LINES` 第三行 | `也从 C 手写数据结构。` | `也用 C 从零手写数据结构。` | "从 C 手写"会被误读为"从 C 开始手写"；与 meta 统一措辞。注意窄屏行宽，见 §7 |
| P0-2 | `index.html:10` meta description | `…也从零手写数据结构。` | `Dai 的个人主页：写每天能用的 macOS 小工具（Swift / TypeScript），也用 C 从零手写数据结构。` | 与 Hero 标题统一；顺带点明两种工具的语言 |
| P0-3 | `index.html:18` og:description | `…也从零手写数据结构。` | `写每天能用的 macOS 小工具（Swift / TypeScript），也用 C 从零手写数据结构。` |同上 |
| P0-4 | `src/components/Gate.tsx:1072` | `calibrating…` | `校准算力中…` | 整句英文→中文 |
| P0-5 | `src/components/Gate.tsx:1071` | `` `target < ${…}…   ${rate} H/s` `` | `` `目标 < ${…}…　${rate} H/s` `` | 同上，`H/s` 保留 |
| P0-6 | `src/components/Gate.tsx:1033` | `found in X s, difficulty Y bits` | `X 秒挖出，难度 Y bits` | 同上，`bits` 保留 |
| P0-7 | `src/components/Gate.tsx:1044` | `first of N peers` | `N 个矿工中最先挖出` | 同上 |

> Gate 里 `hash / prev / nonce / miner` 单个技术名词标签保持英文不变（终端美学），只改整句。

### P1 —— 语感打磨与事实数字

| ID | 位置 | 当前文案 | 建议文案 | 理由 |
|---|---|---|---|---|
| P1-1 | `src/components/Projects.tsx:351` 板块 lede | `三个仓库，三种语言。每个都写了我在里面解决的那个难点，也能直接点开试玩。` | `三个仓库，从 C 到 Swift 再到 TypeScript。每个都写清了我在里面解决的那个难点，也能直接点开试玩。` | tech 标签含 Electron/React/SQLite，"三种语言"不严谨；"写了难点"语感拗 |
| P1-2 | `src/components/Projects.tsx:88` | `每个结构配一个自己的测试驱动。` | `每个结构都配一套自己的测试驱动。` | 量词冗余 |
| P1-3 | `src/components/Projects.tsx:55` | `71 个单元测试覆盖。` | **待 Q1 确认**：默认改为 `82 个 @Test 用例覆盖（Swift Testing）。`，或去数字化为 `配一整套单元测试兜底。` | 当前仓库实测 82 个 `@Test` / 150 条 `#expect` |
| P1-4 | `src/components/About.tsx:15` 里程碑 01 | `我从 C 起步：顺序表、链表、栈、队列、堆、二叉树，一个个手写实现，每个配一套测试驱动。` | `我从 C 起步，把课本上的数据结构一个个亲手实现、配测试跑通——这是后面所有项目的地基。` | 与 Projects 项目 3 的 what 高度重复，About 应讲"为什么"而非再列清单 |
| P1-5 | `src/components/About.tsx:21` 里程碑 02 | `…把终端里的事挪到更合适的窗口里。` | `…把命令行里的对话挪进一个真正的桌面窗口。` | 原句绕 |
| P1-6 | `src/components/About.tsx:27` 里程碑 03 | `…也在记录蓝桥杯的备考过程。…` | **待 Q3 确认**：公开则加链接；不公开则改为 `…也在备考蓝桥杯。` | 避免读者找不到"记录" |
| P1-7 | `src/components/About.tsx:38` | `常用工具` | `常用技术栈` | Electron/React 是框架、SQLite 是数据库，叫"工具"略宽 |

### P2 —— 可选

| ID | 位置 | 当前 | 建议 | 备注 |
|---|---|---|---|---|
| P2-1 | `index.html:15,20` title / og:title | `Dai \| 个人主页` | `Dai \| 写 macOS 小工具的后端学生` | 社交分享更有信息量；看个人偏好，可跳过 |
| P2-2 | `src/components/QuickTranslateDemo.tsx:11,39-42,77` | 端点名 `DeepL / Google / Youdao / Microsoft`，初始 winner `DeepL` | **待 Q2 确认**：若要"还原真实端点"，改为 `ldfy / google / google-mobile / mymemory`（显示名 LDFY / Google / Google Mobile / MyMemory），初始 winner 相应调整；若接受示意名则不变 | 「四路竞速」「四个翻译端点」数量不变，无需改 |

## 4. 明确不改的项（审查通过）

- Nav：logo `Dai`，`项目 / 关于 / 联系`（有测试断言）
- Hero：lede 全句（"十一个公开仓库"已核验）、按钮 `看项目 / 联系我`
- Projects：QuickTranslate 的 `what`；Claude Code GUI 的 `what` / `detail`（`diff` 面向开发者保留）；`demoLabel` `试玩四路竞速 / 试玩断点续写`；链接文案 `在 GitHub 查看源码`；lightbox `关闭` / `放大查看`
- About：里程碑标签 `起步 / 工具 / 当下`；`写过的语言`、`正在学` 及其条目（C++ 同时出现在"写过"与"正在学工程化"不矛盾）
- Contact：全部文案（均有测试断言）与页脚 `© {年} Dai。用 React 和 Vite 构建，本站源码在 GitHub。`
- Gate：`ssh guest@dbexy.me`、`连接 N 个节点，同步 4 个区块`、`N 个矿工在抢 #4，合计尝试`、操作提示、`进入主页` / `直接进入`（有测试断言）
- CodePanel：全部按钮与每步注释（源码已核验与仓库一致）
- ClaudeGuiDemo：全部会话文案与按钮
- QuickTranslateDemo：方向切换、预设例句、placeholder、状态文案（待命/请求中/竞速胜出/已取消/请求失败/冷却）、兜底译文、全挂提示

## 5. 不变更项的原因备忘

以上条目在审查中确认：或准确可信（数字已核验）、或语感已通、或被测试锁定。改动计划不触碰它们，避免"为了改而改"。

## 6. 待你确认的开放问题（阻塞对应项）

- **Q1（阻塞 P1-3）**：「71 个单元测试」的口径是什么？当前仓库实测 82 个 `@Test` / 150 条 `#expect`。用真实数字、还是去数字化？
- **Q2（阻塞 P2-2）**：demo 里的四个端点要还原成真实 provider 名（ldfy / google / google-mobile / mymemory），还是保持 DeepL/Youdao/Microsoft 这种示意名？
- **Q3（阻塞 P1-6）**：蓝桥杯备考记录公开在哪里？公开则 plan 里加链接，不公开就删"记录"二字。

## 7. 实施步骤与验证

1. 等待你确认 §6 的 Q1–Q3，回填到 §3 对应项；
2. 按 **P0 → P1 → P2** 顺序修改，每处改动对照本文档的"建议文案"；
3. 运行验证：
   ```bash
   npm run lint      # oxlint
   npm run build     # tsc -b + vite build
   npm test          # vitest：现有断言不覆盖改动文案，但必须全绿
   ```
4. 手动检查清单（桌面 1440px + 窄屏 390px 各一遍）：
   - Hero 标题第三行变长为「也用 C 从零手写数据结构。」，确认窄屏不溢出、`hero__line` 遮罩动画正常；若溢出，回退为 `也用 C 手写数据结构。`；
   - Gate 挖矿读数面板：四处英文已汉化，`H/s`、`bits`、`hash/prev/nonce/miner` 保留英文；
   - Projects 板块 lede 与三个项目文案通读一遍；
   - About 三张里程碑卡片高度变化是否正常（P1-4 删短了文字）；
   - `index.html` 的 description / og:description / title 长度适合社交卡片。
5. 提交与推送：
   - 注意工作区已有**他人未提交的改动**（`package.json`、`package-lock.json`、`src/index.css`、`vite.config.ts`、多个 `*.test.tsx`、`Portal.*`），**只 add 本次文案改动涉及的文件 + 本 plan 文档**，不要裹挟别人的改动；
   - commit message 用中文简述；push 到 `main` 触发 GitHub Actions 部署到 dbexy.me。

## 8. 风险与回滚

- 纯文案改动，无逻辑风险；唯一排版风险是 Hero 标题第三行变长（已在 §7 落地检查，有回退方案）；
- 若线上出现任何问题，`git revert` 对应 commit 即可整体回滚；
- P2 属于偏好项，可随时跳过，不影响 P0/P1 的价值。

---

## 9. 第二轮审查：Portal 四频道上线后（commit `cea66b5`）

**现状**：新增四选一门扉（`Portal.tsx`）、生活/学习/感悟三个频道（`data/*.ts` + `*View.tsx` + 主题开场 `*Gate.tsx`）、导航频道互切 +「门扉」按钮、按频道的联系文案、`?space=` URL 同步。**第一轮的 P0/P1 至今未实施**（Hero 标题、meta、Gate 英文片段、71 测试数均未变），继续在本清单跟踪。

> 更新（2026-12）：上面这段是第二轮审查当时的快照。第一轮 P0/P1 后来已全部落地（见 §10 与 `c6278e9`、`4809f79` 两笔提交），本节保留原样仅作历史记录。

### 9.1 新增文案中审查通过的部分（核对过，放心保留）

- Portal：标题「选一扇门，走进不同的角落」、副标题、提示「按数字键 1–4」（键盘 handler 确实存在）、品牌「DBEXY.ME · 个人展厅」全部准确；
- `channels.ts`：四个 `portalDesc` / `gateTag` 与各自开场动画（暗室胶片 / 知识脉络 / SHA-256 挖矿 / 光波涟漪）一一对应；`sections` 标签与各 View 的 section id/标题一致；
- 三个频道的 Hero 标题/lede/按钮与各自章节匹配；
- `LIFE_GATE_FRAMES` 前三帧（09A/14A/27A）与 `LIFE_MOMENTS` 逐条一致；`ThoughtsGate` 取前 4 条句摘，句摘区 intro 说法准确；
- 学习笔记内容与仓库事实一致（60s 冷却 = `RaceProvider` 真实默认值；midstate = 本站自己的 sha256 优化；WAL 节流 = `agent-persistence.ts` 机制）；
- Contact 按频道的四句 lede 各自贴切（life 版含「胶片」，被 `Contact.test.tsx` 锁定，不可改）；
- 测试锁定、不可改动的新增文案：频道 tab 名 `生活/学习/技术/感悟`（`App.test.tsx` / `Nav.test.tsx`）、`切换门扉`、`重看开场`、`直接进入`、`进入主页`。

### 9.2 第二轮发现的问题

| ID | 优先级 | 位置 | 问题 | 建议 |
|---|---|---|---|---|
| N1 | P0 | `LifeView.tsx:173`、`StudyView.tsx:81` | **内部维护说明直接展示给访客**：「在 src/data/life.ts 中填入 image 即可显示真实照片」「内容维护在 src/data/study.ts。」——这是写给维护者的注释，不该出现在用户界面（说明已在 data 文件头注释里） | 从 UI 删除这两处；说明保留在 `data/*.ts` 头部注释即可。若你有意做成彩蛋，至少两处语气统一 |
| N2 | P1 | `src/data/life.ts` `LIFE_GATE_FRAMES[3]` vs `LIFE_MOMENTS` | 数据不一致：开场第 4 帧 `36A` 是「书桌窗台 · 雨天台灯与待冲洗负片」，但 moments 里 `36A` 是「桌角托盘 · 待冲洗的几卷负片与旧耳机」，「书桌窗台」实际属于 `21A` | 统一为一处：要么开场第 4 帧改用 `21A` 的数据，要么把 `36A` 的 place/title 改成与 moments 一致 |
| N3 | P1（合并旧 P2-1） | `index.html:10,15,18,20` | title/og 仍是「Dai \| 个人主页」，description 只讲技术向内容；但全站品牌已是「个人展厅」+ 四频道，meta 把自己描述窄了 | title/og:title → `Dai \| 个人展厅`；description 概括四频道，如「Dai 的个人展厅：技术项目与手写数据结构、学习笔记、生活胶片、感悟札记。」 |
| N4 | P2 | `src/data/thoughts.ts` `THOUGHTS_HERO.lines[0..2]` | 「在喧闹的进度条之外，给慢下来和想明白，留一间安静的暗室。」语法略拗 | 可改为「给慢下来、想明白的时候，留一间安静的暗室。」（可选） |
| N5 | P2 | `Portal.tsx` skip 按钮 | 「直接进入生活」略平，可加书名号 | 「直接进入「生活」」（可选） |

### 9.3 第二轮验证方式

除 §7 的 lint/build/test 外，新增：`App.test.tsx` 已 mock Portal 与四个开场，频道切换逻辑有覆盖；手动走一遍 Portal → 各频道开场 → Enter 进入 → 顶部 tab 互切 → 页脚「重看开场 / 切换门扉」，确认 `?space=` 参数同步正常。

---

## 10. 实施记录（两轮 P0/P1 已全部落地）

**开放问题的落地口径**：

- Q1 → 用实测数字：**82 个 `@Test` 用例（Swift Testing）**（仓库 `QuickTranslateTests` 实数 82 个 `@Test` / 150 条 `#expect`）；
- Q2 → demo 端点改为**真实 provider 名**：`ldfy / google / google-mobile / mymemory`（显示 LDFY / Google / Google Mobile / MyMemory），与 `TranslationService.makeDefaultProvider` 一致，初始胜者改为 Google；
- Q3 → 无公开链接，删去「记录」二字，改为「也在备考蓝桥杯」。

**已实施**：P0-1～P0-7（Hero 标题、Gate 四句英文汉化）、P1-1～P1-7（Projects lede/两处措辞/测试数、About 三处、常用技术栈）、N1（删除界面内两处内部维护说明）、N2（开场第 4 帧 36A 与 `LIFE_MOMENTS` 对齐）、N3（title/og 改为「Dai | 个人展厅」，description 概括四频道）。

**放弃**：N5（Portal 跳过按钮加书名号）——与未提交的 `Portal.test.tsx` 断言 `直接进入技术` 冲突，保持原样。

**验证结果**：`oxlint`、`tsc -b && vite build` 与 `vitest` 139 条测试全部通过。实测桌面端（1440px）与窄屏（390px）时，Hero 第三行「也用 C 从零手写数据结构。」均会折成两行，已按 §7 第 4 步约定回退为「也用 C 手写数据结构。」（保留「用 C」消歧，且两端均恢复单行无折行）。

> 更新（2026-12）：本节数字是当时快照——`c0454b4` 扩充后为 191 条，`9d06432` 审计回归批次落地后为 203 条，以 `npm test` 实跑为准。
