# UI 重构总纲（2025-12）

> 本文件是多智能体协作的总纲。设计规格（Gemini）见同目录 `design-spec.md`，文案规格（Claude）见 `copy-spec.md`。工程执行（Devin + Copilot/Mistral 辅助）以两份规格为蓝本。

## 1. 用户原话（必须逐条满足）

- **Q1 排版与动效重构**：现有 UI「一股 AI 塑料味」，排版、进入网页的动画都要重构；**唯一例外是进入技术页面的那个动画（`Gate.tsx`，P2P 网络 + SHA-256 哈希链挖矿开场）保留**。要「满屏的效果」——沉浸式、占满视口的画面。
- **视觉素材**：用户提供了四张说唱歌手 Asen 的专辑图，全部放进 `public/covers/`（webp）：
  - `rooftop.webp`（1192×1164）：低角度仰拍的白瓷砖楼房，一个人坐在楼顶边缘垂腿，左侧大片蓝天白云，路牌（前胜路 / 乐山街 / 万亩梨园），左下角 Parental Advisory 标。情绪：县城、屋顶、蓝调、少年气。**重点运用于网站，需要动画（用户提示：可以做一个平铺展开什么的）**。
  - `doves.webp`（506×508）：纯黑背景上两只高对比黑白摄影的白鸽。**重点运用于网站，需要动画**。
  - `portrait.webp`（334×328）：夜里染金色刺猬头的少年，双手抓着敞开的衣领，背景是虚化的城市灯光。**用作全站头像**。
  - `stage.webp`（330×332）：黑白摄影，台上白帽少年举话筒，台下人群举手，红色「DAY 1」字样。辅助素材，自由使用。
- **不要硬把站长的形象往 Asen 身上扯**：借的是审美气质，不是做乐迷站；不要出现 Asen 名字、歌词、专辑名。
- **Q2 双端适配**：手机端和 PC 端都要好看，不能只在 PC 端好看。**内容也需要重构**：当前设计语言和逻辑都太 AI。
- **Q3 算法优化**：对网页里的所有算法做优化（性能）。

## 2. 美学参照（气质，不是模仿对象）

Asen（艾志恒）：湖北县城出身，Digi Ghetto 成员，专辑《小城故事》写县城记忆与自我解剖——不回避不完美的过去和原生家庭，把它当「根」。要借的劲儿：**真实、坦荡、有根**。视觉气质：胶片摄影、高对比黑白、夜色与城市灯光、县城蓝、红色点睛、人群能量、克制但敢用大版式。

落地到本站的设计关键词：满屏胶片画面（图片占满视口、四周少留白）、颗粒质感、大号宋体/黑体标题压图、编号式排版（01/02/03）、街道牌式的辅助小字、红白黑 + 县城蓝的极简色板、动效克制但准（一次进场、一次揭示、微交互有反馈）。

## 3. 去「AI 塑料味」设计原则（工程与设计共同遵守）

1. **一屏一事**：每个 section 独占一或两屏，标题顶格对齐，不允许下一个 section 的标题在视口里探头。
2. **满屏构图**：视口级画面用 `100svh/100dvh`（移动端注意地址栏），图片 `object-fit: cover` 铺满，文字直接压在图上（带渐变遮罩保证对比度）。
3. **等边对齐**：左右内容边缘一致，任何宽度下不出现单侧出血、不出现横向滚动。
4. **图不配解说**：任何图片/渲染下方不放解释性小字说明；图就是图。
5. **动效三律**：进场只播一次（不随滚动反复触发）；卡片/图片悬停有反馈（抬起 2px、图在框内 1.02–1.03 缩放）；循环动画周期 2.5–4s 且 `prefers-reduced-motion` 下全部静止不隐藏内容。禁止：滚动驱动卡片位移动画、视差滚字、滚动劫持、随机闪烁、每屏淡入。
6. **色板纪律**：页面自身几乎不用彩色，彩色只来自四张封面图与一处红色点睛（DAY 1 红）。禁用紫/薰衣草色系、禁用彩虹渐变。
7. **文案是人话**：见 copy-spec。禁止排比堆砌、空洞形容词、总分总、emoji 装饰。
8. **触控目标 ≥44px**，320px 宽无溢出，固定栏不遮挡内容。
9. **字体**：保留 `@fontsource/noto-serif-sc`（600/900）作为标题字重资产，可引入一套黑色体（系统栈内）做正文/标签对比；不引入外网 CDN 字体。
10. **性能**：图片已全部转 webp；动画优先 CSS/transform，canvas 循环在不可见时必须暂停。

## 4. 现状盘点（重构对象）

React 19 + Vite + TS，无路由，单页状态机：`portal → gate → lifting → done`（sessionStorage：`dai.entered` / `dai.receipt` / `dai.channel`，URL 带 `?space=`）。

| 模块 | 文件 | 处置 |
|---|---|---|
| 四选一门扉 | `src/components/Portal.tsx` + `Portal.css` | **重做**（满屏、封面图入场） |
| 技术频道开场 | `src/components/Gate.tsx`（network.ts + chain.ts + sha256.ts + mine.worker.ts） | **机制保留**：允许配色/字体与新体系协调，玩法与文案结构不动 |
| 生活/学习/感悟开场 | `LifeGate/StudyGate/ThoughtsGate.tsx` | 可重做（各自频道仍需有辨识度的开场） |
| 首屏 | `Hero.tsx` + `Hero.css` | **重做**（满屏、rooftop 压图等） |
| 项目 | `Projects.tsx` + `Projects.css` | 重排版式（等边、去塑料卡片） |
| 关于 | `About.tsx` + `About.css` | 重做 |
| 导航 | `Nav.tsx` + `Nav.css` | 重做（含头像 portrait.webp） |
| 联系 | `Contact.tsx` + `Contact.css` | 重做 |
| 频道内容视图 | `LifeView/StudyView/ThoughtsView.tsx` + `ChannelViews.css` | 重排版式，数据结构可随内容重构微调 |
| 频道元数据 | `src/data/channels.ts`（life/study/tech/thoughts） | 文案改写，字段结构尽量兼容 |
| 设计系统 | `src/index.css` | 重写色板/版式层，但保留 `--hue-*` 环境光机制（项目截图取色） |
| 演示组件 | `CodePanel.tsx`、`ClaudeGuiDemo.tsx`、`QuickTranslateDemo.tsx` | 保留功能，外壳风格随新体系 |
| 测试 | `src/*.test.*`（vitest，80+ 用例） | **必须全绿**；行为契约变了就同步改测试 |

## 5. 硬约束

- 验证三连：`npm run lint && npm test && npm run build`（AGENTS.md）。
- 不引入新的运行时依赖（react/react-dom 之外只有 @fontsource；动画用 CSS/canvas/DOM 原生实现）。
- 四张封面图路径：`/covers/rooftop.webp`、`/covers/doves.webp`、`/covers/portrait.webp`、`/covers/stage.webp`（public 下，按 URL 引用）。
- 移动端优先用 `100svh/100dvh`、`env(safe-area-inset-*)`；触控与指针设备分别考虑（`pointer: fine` 才开鼠标跟随）。
- 事实不得编造：站长 Dai、后端方向学生、11 个公开仓库、C/Swift/TypeScript 技术栈等以现有数据文件为准。
- Gate.tsx 的挖矿玩法、四频道结构、`?space=` 参数与 sessionStorage 契约保持可用（测试会验证）。

## 6. 分工

1. **Gemini（设计总监）**：研究参照（GitHub 高星动效实现、优秀设计站/个人站，不止技术站）→ 产出 `design-spec.md`。
2. **Claude（文案总监）**：读遍现有文案 → 产出 `copy-spec.md`（语气、逐屏改写、信息架构重构）。
3. **Devin（工程主力）**：按两份规格执行重构，辅助：Copilot、Mistral。
4. **GPT（测试总负责）**：全局工程测试 + 回归验证。
