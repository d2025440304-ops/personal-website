# dbexy.me UI 全面重构设计规格（Design Spec）

> **定位**：本文档是 `dbexy.me` 视觉与交互重构的可执行设计蓝图，与同目录 `brief.md`、`copy-spec.md` 配套使用。所有色值、字号、间距、行列数、时长、延迟与缓动曲线均为确定值，工程师可直接落地。
> **气质定调**：**县城胶片暗房 × 独立黑胶封套 × 硬核工程手稿**——真实、坦荡、有根、克制而敢用大版式。彻底剔除「暗场 SaaS 磨砂圆角卡片 + 霓虹发光字 + 滚动 3D 翻转」的 AI 塑料套路。

---

## 0. 外部调研与参照

为跳出纯技术模板的同质化，本次调研覆盖 **GitHub 开源动效标杆实现** 与 **独立导演 / 电影厂牌 / 摄影视觉获奖站点** 两类来源。因本项目硬约束「不引入新运行时依赖（零 GSAP / Three.js / Anime.js）」，所有动效均提炼其几何与时序原理，用原生 **CSS Grid + Custom Properties + `@keyframes`** 实现。

### 0.1 GitHub 动效开源实现参照

| 项目 / 仓库 | 链接 | 可借鉴的具体机制与本站落地 |
|---|---|---|
| **codrops/ImageTilesMenu** | https://github.com/codrops/ImageTilesMenu | 菜单交互与多块图片瓷砖（tiles）组合成满屏画面的联动结构 → 映射为本站 **Portal 四频道目录与满屏封面的瓷砖揭示**。 |
| **codrops/SliceRevealer** | https://github.com/codrops/SliceRevealer | 将完整图像切分为等宽/网格遮片并错峰掀开，取代廉价整图淡入 → 映射为 **Portal `6×4` 瓷砖平铺展开** 与 **Hero 进场竖向切口揭示**。 |
| **codrops/GridRevealEffects** | https://github.com/codrops/GridRevealEffects | 基于行列坐标 `(r, c)` 计算对角线/中心扩散的 stagger 延迟公式 → 映射为本站纯 CSS `--delay` 对角波浪展开公式（零 JS 动画库）。 |
| **codrops/FullscreenClipEffect** | https://github.com/codrops/FullscreenClipEffect | 满屏图像与局部画框之间用 `clip-path: inset(...)` 硬切转场 → 映射为 **Portal 悬停切换频道底图的硬切揭示**，杜绝模糊溶解。 |
| **codrops/BlockRevealers** | https://github.com/codrops/BlockRevealers | 单色实块沿单轴扫过完成内容切换（`scaleX: 0→1→0` 换 `transform-origin`）→ 映射为 **顶部频道切换 `420ms` 黑幕红线擦过过场**。 |

### 0.2 非技术类独立设计与获奖站点参照

| 站点 / 工作室 | 链接 | 可借鉴的设计语言与本站落地 |
|---|---|---|
| **Salomon Ligthelm**（Awwwards SOTD，纽约影视导演个人站） | https://salomonligthelm.com | 零圆角卡片的「编辑部文字目录（Editorial Index）」+ 悬停瞬切满屏摄影背景；文字直接压在暗调摄影上 → 映射为 **Portal 满屏摄影 + 底部 4 栏硬朗索引条**。 |
| **A24 Films**（独立电影厂牌官网） | https://a24films.com | 黑白银盐高对比底色、大号衬线标题顶格排布、满幅出血剧照与极克制的单色点睛，把网站做成纸质独立影志（Zine）→ 映射为 **整站直角版式、思源宋体 900 纯白压图、一屏一事**。 |
| **Aristide Benoist**（独立视觉导演 / 创意开发者） | https://aristidebenoist.com | 画幅占绝对主导、极少装饰线框、图片悬停只做 `1.02–1.03` 内缩放与克制抬起 → 映射为 **Projects 展台与 LifeView 照片网格的去装饰化改造**。 |
| **Studio Dumbar**（视觉与动态品牌工作室） | https://studiodumbar.com | 超大字号本身即视觉图形，裸露清晰的 1px 结构线与编号系统（`01/02/03`）→ 映射为 **About 档案表与 Contact 超大宋体邮箱收尾**。 |
| **Awwwards 摄影 / 导演获奖精选**（如 *Edoardo Smerilli*、*Adovasio*） | https://www.awwwards.com/awwwards/collections/photographers-portfolios-pcd1q/ | 深黑夜场 + 极低透明度胶片颗粒（SVG `feTurbulence` 静态平铺而非实时重绘）+ 快速频道/索引切换，保证摄影情绪不被 UI 控件打断。 |

---

## 1. 设计语言定义

### 1.1 色板体系（取色自四张实拍封面）

彻底废除原有偏紫的赛博蓝黑底（`#0e121a`）、紫调高光（`#a9bdff`）与薰衣草紫频道色（`176 154 242`）。页面自身保持**极简黑白灰**，彩色仅来自四张封面图、三件作品截图的克制环境光，以及全站唯一的点睛色 **DAY 1 红**。

```css
:root {
  color-scheme: dark;

  /* === 1. 基础底色：夜黑（Night Black，取自 doves.webp 纯黑夜空与 portrait.webp 暗夜） === */
  --bg: #08090b;           /* 主页面底色：近纯黑，微带炭黑质感 */
  --bg-deep: #040506;      /* Portal / 开场幕布 / Contact 收尾底（与 doves.webp #000 无缝融边） */
  --bg-surface: #0f1115;   /* 次级实体表面（代码面板、互动演示底色，拒用半透明磨砂玻璃） */
  --bg-elevated: #161920;  /* 弹窗 / Lightbox 承载面 */

  /* === 2. 文字与线框：纸白（Paper White，取自 rooftop.webp 白瓷砖与 doves.webp 羽翼高光） === */
  --text: #f0efea;         /* 主文字与大标题纯色（微暖银盐相纸白，取代冷蓝白 #e9ecf1） */
  --text-soft: #9b9da3;    /* 正文辅助说明、副标题（对比度 ≥ 7.2:1 on #08090b） */
  --text-muted: #666970;   /* 编号、时间戳、次级元数据（对比度 ≥ 3.8:1，仅用于非关键辅标） */
  --line: rgb(240 239 234 / 11%);        /* 常规结构细线 */
  --line-strong: rgb(240 239 234 / 24%); /* 激活边框、表格主分隔线 */
  --line-solid: #23262d;                 /* 实心 1px 网格线（用于无透明重叠干扰处） */

  /* === 3. 主题色与唯一点睛色 === */
  --county-blue: #46769b;        /* 县城蓝（RGB: 70 118 155，取自 rooftop.webp 晴空与路牌） */
  --county-blue-rgb: 70 118 155;
  --sign-blue: #16334d;          /* 街道牌深蓝底（用于路牌式徽标/坐标底） */
  --accent: #7da8c9;             /* 暗底可读县城浅蓝（文本链接、代码函数、焦点环，对比度 7.8:1） */
  --day1-red: #d92b2b;           /* DAY 1 红（RGB: 217 43 43，取自 stage.webp 红字） */
  --day1-red-rgb: 217 43 43;
  --day1-red-bright: #e83b3b;    /* 悬停/细线高亮红 */

  /* === 4. 代码与 Diff 语义色 === */
  --code-comment: #6e737d;
  --diff-del: #e88b8b;
  --diff-del-bg: rgb(217 43 43 / 14%);

  /* === 5. 作品环境光（保留 --hue-* 变量名，彻底移除紫色成分） === */
  --hue-qt: 70 118 155;    /* QuickTranslate：县城蓝（替代原蓝紫 112 122 240） */
  --hue-cc: 92 162 178;    /* Claude Code GUI：冷青灰（取自界面青色调，降低荧光感） */
  --hue-ds: 204 156 96;    /* DataStructure：铁锈暖琥珀（呼应 rooftop 瓷砖锈迹与 C 关键字） */

  /* === 6. 四频道极克制色相（彻底删除原薰衣草紫 176 154 242） === */
  --hue-life: 204 156 96;      /* 生活：暗室胶片暖琥珀 */
  --hue-study: 108 164 148;    /* 学习：克制青灰绿 */
  --hue-tech: 125 168 201;     /* 技术：县城浅蓝 */
  --hue-thoughts: 224 221 214; /* 感悟：银盐纸白（配 DAY 1 红做点睛，零紫色） */
}
```

**色板纪律（红线）**：
- **DAY 1 红（`#D92B2B`）全站面积单屏 < 1%**：仅用于 ① Portal 当前聚焦门的 `2px` 顶部/左侧指示条；② Nav 当前频道 `2px` 底部短标与头像右下角 `6×6px` 状态方点；③ 编号前缀分隔斜杠 `/`（如 `01 / TECH`）；④ 频道切换黑幕的 `2px` 先导边线。严禁用于整块按钮底色、大段文字或大面积背景。
- **禁用紫/薰衣草色、禁用彩虹渐变、禁用 `.text-sheen` 金属字渐变**（保留 `.text-sheen` 类名时直接重置为 `color: var(--text); background: none;` 或从 TSX 中移除，避免金属灰渐变破坏印刷实感）。

---

### 1.2 字体与版式系统

```css
:root {
  --font-serif: 'Noto Serif SC', 'Songti SC', 'STSong', serif;
  --font-sans: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB',
    'Microsoft YaHei', 'Segoe UI', sans-serif;
  --font-mono: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
}
```

#### 字重与角色分工（思源宋体仅引入 600 & 900，零外网 CDN）

| 层级 | 字体 / 字重 | PC 字号（≥1024px） | 手机字号（390px / 320px） | 行高 / 字距 | 用途 |
|---|---|---|---|---|---|
| **Display（首屏压图主标题）** | 思源宋体 `900` | `clamp(3.2rem, 6.4vw, 5.75rem)`（51–92px） | `clamp(2.1rem, 9.2vw, 2.75rem)`（34–44px） | `1.08` / `-0.025em` | Hero H1、ChannelHero H1 |
| **Section H2（章节顶格大标）** | 思源宋体 `900` | `clamp(2.2rem, 4.2vw, 3.5rem)`（35–56px） | `clamp(1.75rem, 7.2vw, 2.2rem)`（28–35px） | `1.12` / `-0.02em` | 项目 / 关于 / 联系 / 切片 / 主线 / 札记 |
| **Item H3（项目/随笔主标）** | 思源宋体 `900` | `clamp(1.65rem, 2.6vw, 2.25rem)`（26–36px） | `clamp(1.35rem, 5.5vw, 1.6rem)`（22–26px） | `1.20` / `-0.015em` | 项目名、Portal 频道名、笔记/随笔标题 |
| **Editorial Pull（工程难点/句摘）** | 思源宋体 `600` | `clamp(1.12rem, 1.55vw, 1.35rem)`（18–21.6px） | `1.06rem`（17px） | `1.65` / `0` | `.stage__detail`、`.fragment__quote`、感悟开场句 |
| **Body（正文黑体）** | 系统黑体 `400` | `1rem`（16px） | `0.9375rem`（15px） | `1.75` / `0` | 导语、项目描述、随笔段落（单行限宽 `38ch`） |
| **Index / Sign（编号与街道牌小字）** | 等宽字体 `500` | `0.75rem`（12px） | `0.6875rem`（11px） | `1.4` / `0.12em` | `01 / 03`、坐标标签、日期、技术栈标签（开启 `tabular-nums`） |

#### 标志性排版构件

1. **编号式章节头（Editorial Index Header）**：
   - 每个 Section 顶部统一左对齐，格式为两行紧密组合：
     - 上行（等宽 `12px`，大写，`letter-spacing: 0.14em`）：`<span class="idx-num">01</span> <span class="idx-slash">/</span> <span class="idx-en">PROJECTS</span>`（其中 `/` 用 `--day1-red`）。
     - 下行（思源宋体 `900`）：章节中文大标题（顶格对齐，左侧零缩进）。
2. **街道牌式辅助小字（Street-Sign Label）**：
   - 灵感源自 `rooftop.webp` 右下角的蓝底白字中国街道指示牌。
   - 样式规范：`border-radius: 0`（直角）；常规元数据采用 `border: 1px solid var(--line-strong); padding: 3px 8px; font-family: var(--font-mono); font-size: 0.72rem; letter-spacing: 0.08em; text-transform: uppercase;`；重点坐标牌（如 Hero / Portal 角落路牌标识）采用 `background: var(--sign-blue); border: 1px solid rgb(125 168 201 / 42%); color: var(--text);` 双行排布（中文在上 `11px` + 英文/编号在下 `10px`，中间 `1px` 白线隔开）。
3. **硬朗圆角纪律（彻底去胶囊化）**：
   - 全站按钮、输入区、代码面板、展示画框、筛选标签统一改为 **直角或微切角（`border-radius: 2px`）**，全局 `--radius: 2px`。
   - **禁止**对任何按钮、导航轨道、筛选标签、技术栈标签使用 `border-radius: 999px`！

---

### 1.3 质感系统（克制、按需、零性能隐患）

1. **静态胶片颗粒（Film Grain）**：
   - **仅应用于摄影画面容器**（Portal 封面层、Hero / ChannelHero 摄影层、LifeView 照片框）的 `::after` 伪元素，**禁止**挂在 `position: fixed` 全屏层上（避免滚动时触发全屏 SVG 滤镜重绘）。
   - 采用 `200×200px` SVG Data URI 静态平铺（`numOctaves="2"`，绝不逐帧动画）：
     ```css
     .film-grain::after {
       content: '';
       position: absolute;
       inset: 0;
       z-index: 2;
       pointer-events: none;
       opacity: 0.045;
       mix-blend-mode: overlay;
       background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
       background-repeat: repeat;
       background-size: 200px 200px;
     }
     ```
2. **摄影压字对比度遮罩（Editorial Scrim）**：
   - 所有压字满屏图使用多层非均匀渐变，既保证文字区对比度 **≥ 7:1**，又保住天空与人物主体的原生明度：
     - **底部重压型**（用于 Hero & Portal）：`linear-gradient(180deg, rgb(4 5 6 / 38%) 0%, rgb(4 5 6 / 12%) 34%, rgb(8 9 11 / 56%) 68%, rgb(8 9 11 / 94%) 92%, #08090b 100%)`
     - **左侧护字型**（PC 宽屏压字加护）：`linear-gradient(90deg, rgb(8 9 11 / 72%) 0%, rgb(8 9 11 / 28%) 48%, transparent 78%)`
3. **扫描线 / 精密线框**：
   - 仅保留在 `Gate.tsx`（技术区块网络）与 `CodePanel.tsx` / `StudyGate.tsx` 内部，透明度 ≤ `4%`。正文与 Hero 彻底移除手电筒网格（`.hero__grid`）与漂浮霓虹光斑（`.portal__light`、`.hero__light`、`.contact::before`）。

---

## 2. 满屏布局系统与双端适配

### 2.1 全局网格与等边对齐规则

```css
:root {
  --wrap: 1280px;
  --gutter: clamp(32px, 4vw, 64px); /* PC ≥1024px */
  --nav-h: 64px;
}

@media (max-width: 1023px) {
  :root {
    --gutter: 24px;
  }
}

@media (max-width: 639px) {
  :root {
    --gutter: 20px;
    --nav-h: 56px;
  }
}

@media (max-width: 359px) {
  :root {
    --gutter: 16px;
  }
}
```

- **等边对齐铁律**：
  1. 页面所有内容层（`Nav` 内部、`Portal` 顶底栏、`Hero` 压图文字与按钮、`Projects` 标题与展品外沿、`About` 表格、`Contact` 邮箱与页脚）**全部放入同一个 `.container` 标尺**（`max-width: 1280px; padding-inline: var(--gutter)`），左右基线在任何视口下 100% 垂直齐平。
  2. 全幅摄影底图允许 `100%` 铺满容器宽度（父容器设 `overflow-x: clip`），但禁止任何元素使用 `100vw` 负外边距技巧导致滚动条出现时单侧溢出。
  3. 320px 极窄屏必须零横向滚动条（`document.documentElement.scrollWidth <= window.innerWidth`），长英文项目名保留 `_\u200b` 零宽断点与 `overflow-wrap: anywhere`。
  4. **一屏一事（No Peeking）**：首屏固定 `min-height: 100svh; height: 100dvh`（移动端 `min-height: 100svh`），每个独立内容 Section 上边距 ≥ `clamp(88px, 12vh, 136px)`，且每个主要展示单元（Hero、每个项目展台、About、Contact）构图自成一屏，禁止下一节标题在首屏或当前展台底部探头。
  5. **触控与安全区**：所有可点击元素（链接、按钮、tab、芯片、头像链接）点击热区 `min-height: 44px; min-width: 44px`；顶栏含 `padding-top: env(safe-area-inset-top)`，底栏/满屏底边含 `padding-bottom: env(safe-area-inset-bottom)`；`html { scroll-padding-top: calc(var(--nav-h) + 16px + env(safe-area-inset-top)); }`。

### 2.2 逐 Section 构图与三端规格（PC ≥1024px / 手机 390px / 极窄 320px）

| Section | 视口占比 | PC 构图（≥1024px） | 手机构图（390×844px） | 极窄兜底（320×568px） |
|---|---|---|---|---|
| **Portal（四选一门扉）** | `height: 100dvh`（兜底 `100svh`）满屏锁死 | **满屏胶片封面铺底** + 瓷砖展开遮片；顶部细栏左 `DBEXY.ME / 00`、右「直接进入{频道}」直角线框按钮；中左偏下压一句大号主标题（可随悬停频道短标联动）；**底部贴底 4 等分编辑部频道栏**（`grid-template-columns: repeat(4, 1fr)`，顶 1px 线，每栏含 `01 / LIFE`、宋体大字频道名、1 行精炼说明、右下角 `→`）。 | 上半屏 `46svh` 展示满屏封面画布与顶栏（精简标识 + 跳过按钮）；下半屏贴底 **4 行横向紧凑索引列表**（每行 `min-height: 58px`，左 `01` + 宋体频道名 `1.25rem`，右开场标签 + `→`，隐藏长描述或缩为 1 行省略，确保 **390×844 一屏无滚动全览**）。 | 封面画布缩为 `36svh`，4 行索引每行 `52px`，字体缩至 `1.12rem`，容器允许 `overflow-y: auto` 安全兜底，顶栏左右 `gap: 8px` 不换行挤压。 |
| **Nav（顶部固定导航）** | `height: 64px`（PC）/ `56px`（手机） | 顶部全宽，未滚动时透明 + 极浅顶渐变保证压图可读；滚动 `>40px` 切为实底 `rgb(8 9 11 / 92%)` + `border-bottom: 1px solid var(--line)`（不用高饱和模糊）。**左**：`32×32px` `portrait.webp` 方形头像 + `Dai`；**中**：4 个纯文本频道 tab（无胶囊外壳，激活态底部 `2px` `#D92B2B` 短标）；**右**：页内锚点 + 直角边框「门扉」按钮。 | **左**：`28×28px` 头像（始终保留！不再隐藏）+ `Dai`；**中**：4 频道精简 tab（`padding: 0 8px`，`font-size: 0.82rem`，`min-height: 44px`）；**右**：隐藏页内锚点，保留直角「门扉」按钮（`padding: 0 10px`）。 | 头像 `26×26px` 保留，隐藏 `Dai` 文字（仅留头像作回顶链接，`aria-label="Dai 回到顶部"`），4 频道 tab `padding: 0 6px; font-size: 0.78rem`，右侧「门扉」图标/两字按钮，总宽 `< 288px` 绝对不溢出。 |
| **Hero（技术主首屏）** | `min-height: 100svh; height: 100dvh` | **`rooftop.webp` 100% 满屏出血压底**（`object-position: 50% 28%` 保留屋顶少年与蓝天、裁掉左下 PA 标）。画面右上（安全区内）放一枚路牌式等宽坐标块；**左下 1/3 区域顶格压放思源宋体 900 大标题**（3 行，逐行遮罩升起，纯纸白 `#F0EFEA`）；最底端 `1px solid var(--line-strong)` 横线下方：左 1 句导语，右 2 枚直角按钮（纸白实心主按钮「看项目」+ 1px 线框副按钮「联系我」）。 | `min-height: 100svh`，`rooftop.webp` 竖屏构图设为 `object-position: 42% 24%`（人物居画面中上黄金区，蓝天在上，建筑瓷砖在右）；标题与按钮沉底对齐（`justify-content: flex-end`，底距 `28px + safe-area`），上方留足 `45svh` 让屋顶画面完整呼吸；两枚按钮并排 `grid-template-columns: 1fr 1fr; gap: 10px`（均 `min-height: 46px`）。 | 标题降至 `clamp(1.85rem, 8.8vw, 2.2rem)`，按钮仍保持双列或全宽 `44px` 高，保证首屏全部信息落在 `568px` 视口内，绝不让下方项目标题探头。 |
| **ChannelHero（生活/学习/感悟首屏）** | `min-height: 100svh; height: 100dvh` | 与技术 Hero 同构图骨架，按频道切换视觉底图（见第 4 节）：**生活**用 `rooftop.webp` 街角路牌暖调胶片裁切；**学习**用深黑工程坐标底 + 极细 1px 建筑等分线 + 县城蓝路牌索引；**感悟**用纯黑 `#040506` + 右侧满幅 `doves.webp` 白鸽压底。全部采用宋体 900 压左下、底线双按钮。 | 与技术 Hero 手机端一致，底图焦点自适应，`doves.webp` 在手机端置于上半屏中右部（`top: 10%; width: 78%`），与左下标题互不遮挡。 | 字号自动 `clamp` 收紧，保证一屏完整容纳。 |
| **Projects（项目展厅，3 展台）** | 章节头独立区 + 每展台 `min-height: 88svh` | 章节头顶格左对齐（`01 / PROJECTS` + 宋体 900「项目」）。每个展台上下以 `1px solid var(--line-solid)` 分隔，采用 **非对称编辑部双栏（无圆角卡片壳）**：<br>• `01 QuickTranslate`：12 列宽幅上展台（截图占 10 列左对齐等边或 12 列满容器宽，下配 5:7 双栏文字）<br>• `02 Claude Code GUI`：4:8 左文右图<br>• `03 DataStructure_Employment`：7:5 左代码面板右文<br>截图外框为 `2px` 直角 + `1px solid var(--line-strong)`，背后仅留极克制的单层 `--hue-*` 底部微光（不透明度 `0.18`，非大团雾晕）。**移除 3D 滚动翻转与悬停倾斜**。 | 全单栏垂直堆叠（图/代码在上，文字在下），左右严格贴齐 `20px` gutter；「试玩」切换按钮改为直角 1px 线框满宽或等宽条，高度 `44px`；`CodePanel` 保持数组可视化前置（沿用已有优秀移动端顺序），源码可折叠。 | `CodePanel` 9 格数组 `gap: 3px`，字号 `0.72rem`，所有控制按钮 `min-height: 44px`（原有 40px 升至 44px 达标）。 |
| **About（关于板块）** | `min-height: 92svh` | 彻底废除玻璃圆角卡与胶囊。**左栏（3fr）**：`02 / ABOUT` + 宋体「关于」+ `72×72px` `portrait.webp` 档案照 + 等宽身份注记（`DAI · BACKEND · 11 REPOS`）；**右栏（9fr）**：上方为 **3 行纯线框编年列表**（上下 1px 线，无圆角无背景，左 `01/02/03` 编号，右正文）；下方为 **3 列等分纯线框事实表**（写过的语言 / 常用技术栈 / 正在学），标签改为等宽直角街道牌文字（`·` 分隔或 1px 直角小框，零药丸）。 | 单栏：顶部横向小栏放 `56×56px` 头像与「关于」标题；下方 3 行编年纯线列表；事实表改单列分段，左右严格等边对齐。 | 事实表标签自动 `flex-wrap`，padding 收紧至 `14px 0`，无溢出。 |
| **Contact（联系 + 页脚）** | `min-height: 78svh` | 独立暗场收尾屏（底色 `#040506`）。**右侧/右后方无缝融合 `doves.webp`**（`mix-blend-mode: lighten`，宽度 `min(460px, 38vw)`，零边框）；**左侧顶格**：`03 / CONTACT` + 宋体「联系」+ 导语 + **超大纯纸白思源宋体 900 邮箱**（`clamp(1.6rem, 3.8vw, 3.2rem)`，悬停画 `2px` `#D92B2B` 下划线）+ 3 枚直角 1px 线框操作按钮（复制邮箱 / 写邮件 / GitHub）。最底端 `1px solid var(--line-solid)` 页脚行保留版权、源码、挖矿凭证、重看开场、切换门扉。 | 单栏，`doves.webp` 缩小至 `220px` 居右上角低透明度（`opacity: 0.42`）不干扰阅读；邮箱 `clamp(1.12rem, 5.4vw, 1.65rem)` 单行/自然断行；3 枚操作按钮 `flex-wrap`，每枚 `min-height: 44px`；页脚双行整齐排列。 | 邮箱允许 `overflow-wrap: anywhere` 不断裂版面；操作按钮全宽或两列排布，所有按钮 ≥44px。 |
| **Life / Study / Thoughts Views** | 各 Section 顶格分屏 | 统一废除玻璃圆角卡与胶囊筛选器：<br>• 筛选条改为**底线 Tab**（激活态 2px `#D92B2B` 底线，直角无框）。<br>• **LifeView**：3 列胶片联系表（Contact Sheet）网格，`gap: 1px` 配合 `--line-solid` 外框形成摄影底片格；无真实照片的切片改为纯黑印刷索引卡（大号 `FRAME 09A` 等宽水印 + 标题 + 地点），彻底废除假渐变占位图；下方日常坐标改用与 About 一致的无胶囊线框表。<br>• **StudyView**：3 列等高 1px 实线主线表 + 2px 直角进度条；笔记改为全宽纯细线折叠行（左日期/类型、中宋体标题、右 `+ / -`）。<br>• **ThoughtsView**：札记改为杂志目录折叠行；句摘改为 2 列无圆角大留白宋体印刷块（左 `2px` 纸白/红竖线，无紫色）。 | 全部切为单栏等边列表；筛选 Tab 横向自然换行或单行可滑（不触发页面级横向滚动）；每条折叠触发区与卡片高度舒适，点击热区 ≥44px。 | 单栏 `16px` gutter，折叠行内间距 `14px 0`，字体与行距清晰不挤。 |

---

## 3. 动效规格（重点）

严格遵守 **动效三律**：
1. **进场只播一次**（绝不随滚动反复触发；彻底删除 `Projects.css` 的 `animation-timeline: view()` 滚动位移与 3D 翻转）。
2. **微交互有克制反馈**：按钮/可点行抬起 `2px`（`translateY(-2px)`），图片在框内放大 `1.025`（`1.02–1.03`）。
3. **循环动画周期 `2.5–4s`**，且 `@media (prefers-reduced-motion: reduce)` 下全部静止、**内容保持 100% 可见**（`opacity: 1; transform: none;`）。

### 3.1 Portal 入口：满屏「白瓷砖平铺展开（Tile Unfold）」动画（核心大秀）

灵感直接取自 `rooftop.webp` 建筑立面的白色瓷砖网格与 `codrops/SliceRevealer` + `codrops/GridRevealEffects`。

#### A. DOM 与图层结构（零亚像素接缝方案）

不使用「把图片切 24 份设为每块 `background-image`」的旧做法（在响应式 `object-fit: cover` 下极易错位和出现 1px 缝隙），改用 **双层合成结构**：
1. **底层（`.portal__backdrop`）**：一张完整的全屏 `<img>`（`object-fit: cover`）+ 静态胶片颗粒 `::after` + 压字对比度遮罩 `.portal__scrim`。
2. **遮片层（`.portal__tiles`，`aria-hidden="true"`）**：覆盖在满屏上方的 CSS Grid 矩阵，由 `N` 块纯夜黑 `#040506` 瓷砖 `.portal__tile` 组成，瓷砖之间用 `box-shadow: inset 0 0 0 0.5px rgb(240 239 234 / 7%)` 勾出极细的建筑瓷砖缝。
3. **前景内容层（`.portal__ui`）**：顶栏（标识 + 跳过按钮）+ 中部精简标题 + 底部 4 栏频道目录门。

#### B. 精确矩阵参数、错峰公式与时间线

| 参数 | PC（≥1024px） | 平板（640–1023px） | 手机（<640px） |
|---|---|---|---|
| **网格行列（cols × rows）** | `6 × 4`（24 块） | `4 × 4`（16 块） | `3 × 5`（15 块） |
| **每块瓷砖属性** | 写入内联 CSS 变量 `--r`（0..rows-1）、`--c`（0..cols-1） | 同左 | 同左 |
| **错峰延迟公式** | `delay = 60ms + (r + c) * 48ms + ((r * 3 + c) % 2) * 18ms` | `delay = 60ms + (r + c) * 52ms + ((r + c) % 2) * 16ms` | `delay = 50ms + (r + c) * 48ms + ((r + c) % 2) * 14ms` |
| **首块 / 末块延迟** | `60ms` / `462ms` | `60ms` / `388ms` | `50ms` / `352ms` |
| **单块展开时长** | `540ms` | `520ms` | `500ms` |
| **缓动曲线（Easing）** | `cubic-bezier(0.76, 0, 0.24, 1)` | 同左 | 同左 |
| **变换原点（transform-origin）** | `50% 0%`（自下向上利落卷收，像一格格瓷砖翻开露出背后的蓝天与楼顶） | 同左 | 同左 |
| **关键帧（`@keyframes tile-unfold`）** | `0% { transform: scaleY(1); }` → `100% { transform: scaleY(0); }` | 同左 | 同左 |
| **总揭示完成时间** | `~1002ms`（1.0 秒一次播完） | `~908ms` | `~852ms` |

#### C. 同步层次时序表（从 `t = 0ms` 挂载开始，仅播一次）

- **`0ms → 1050ms`（底层影像镜头稳落）**：`.portal__img` 执行 `scale(1.06) → scale(1.0)`、`filter: brightness(0.75) → brightness(1)`，缓动 `cubic-bezier(0.22, 1, 0.36, 1)`。
- **`60ms → 1002ms`（瓷砖平铺展开）**：24 块 `.portal__tile` 按对角线波浪从左上角（蓝天电线处）向右下角（前胜路路牌处）依次 `scaleY(1) → scaleY(0)` 掀开。播完后（`t = 1050ms`）将 `.portal__tiles` 置为 `display: none` 或移除，零常驻 GPU 图层。
- **`420ms → 960ms`（前景目录与标题进场）**：
  - 顶栏 `.portal__top`：`opacity: 0 → 1`，`delay: 360ms`，`duration: 420ms`。
  - 主标题 `.portal__title`：遮罩上浮 `translateY(100%) → 0`，`delay: 440ms`，`duration: 620ms`，`cubic-bezier(0.22, 1, 0.36, 1)`。
  - 底部 4 扇门（`life / study / tech / thoughts`）：`translateY(16px) → 0` + `opacity: 0 → 1`，`duration: 460ms`，错峰 `delay = 500ms + idx * 55ms`（`500 / 555 / 610 / 665ms`）。
- **`prefers-reduced-motion: reduce`**：直接不渲染/隐藏 `.portal__tiles`，底层图像与 4 扇门立即以最终态 `opacity: 1; transform: none` 呈现。

#### D. 四频道门与封面图的悬停/聚焦联动

悬停或键盘聚焦 4 扇门时（同时保持 `setFocused(id)` 与跳过按钮文案同步，兼容全部 `Portal.test.tsx` 用例）：
1. **底层影像硬切切换**：4 张对应视觉层叠在 `.portal__backdrop` 内，新激活层执行单向硬切揭示：
   - `@keyframes portal-cover-wipe`: `from { clip-path: inset(100% 0 0 0); transform: scale(1.03); } to { clip-path: inset(0 0 0 0); transform: scale(1); }`
   - 时长：`380ms`，缓动：`cubic-bezier(0.22, 1, 0.36, 1)`（若连续快速划过，由当前激活 key 替换即可，不堆积队列）。
   - 四个频道对应的底图配置见第 4 节总表。
2. **目录条视觉联动**：
   - 激活门顶部 `2px` 边框由 `transparent` 展开为 `--day1-red`（`#D92B2B`），`transform: scaleX(0) → scaleX(1)`，`transform-origin: left`，`260ms cubic-bezier(0.22, 1, 0.36, 1)`。
   - 频道名从 `rgb(240 239 234 / 72%)` 亮为 `#F0EFEA`，右下角箭头 `→` 右移 `4px`。
3. **点击进入离场（可选快速收拢）**：
   - 点击任意门扉（或按 `1–4`）时，可直接触发 `onSelect(id)` 进入对应 Gate（**注意**：不要加长阻塞延迟以免破坏 `Portal.test.tsx` 同步断言 `expect(onSelect).toHaveBeenCalledExactlyOnceWith(...)`！离场视觉衔接交给目标 Gate 的进场第一帧完成，零测试破坏）。

---

### 3.2 Hero 进场动画（一次播完）

当 `App` 从 `gate` / `lifting` 进入 `done`（或在 `data-intro="hold"` 解除）时播放，**仅播一次**：
1. **背景满屏图揭示（`.hero__media`）**：
   - 取消原有鼠标手电筒光场；改为 **4 条竖向胶片幕条（`.hero__strip`，各宽 25%）** 从下往上依次撤出（`scaleY(1) → scaleY(0)`，`transform-origin: top`），错峰 `delay = i * 65ms`（`0 / 65 / 130 / 195ms`），单条时长 `520ms`，缓动 `cubic-bezier(0.76, 0, 0.24, 1)`；同时图片自身做 `scale(1.045) → scale(1.0)`（`900ms cubic-bezier(0.22, 1, 0.36, 1)`）。
   - 注：如果从 Portal 直接「跳过」进入，此进场 720ms 即刻完整呈现；如果从 Gate 中线裂开进入，与幕布上卷衔接丝滑。
2. **大标题逐行遮罩升起（`.hero__line > span`）**：
   - 保留原有遮罩容器，调整为纯白宋体 `900`，`translateY(108%) → 0`，时长 `720ms`，缓动 `cubic-bezier(0.22, 1, 0.36, 1)`，错峰 `delay = 160ms + i * 85ms`（3 行分别为 `160ms / 245ms / 330ms`）。
3. **底栏与路牌角标（`.hero__foot` & `.hero__sign`）**：
   - `opacity: 0 → 1` + `translateY(10px) → 0`，时长 `480ms`，`delay: 420ms`。
4. **指针设备极微视点响应（仅 `@media (pointer: fine)` 且 `prefers-reduced-motion: no-preference`）**：
   - 对满屏背景图施以最大 `±6px` 的缓慢反向位移（`scale(1.02) translate3d(dx, dy, 0)`，阻尼 `0.06`），赋予屋顶画面轻微景深，离开 Hero 视口即停止 rAF 循环（用 `IntersectionObserver` 监听可见性，不可见时 0 CPU 占用）。

---

### 3.3 频道切换过场（Nav Tab 互切）

站内通过顶部 `Nav` 点击切换频道时（`switchChannel`）：
- **实现方式**：App 级挂载轻量化 `<div className="channel-wipe" aria-hidden="true" />`，点击不同频道 tab 时触发一个 `420ms` CSS keyframe（不阻塞 `setChannel` 同步状态更新，确保 `Nav.test.tsx` 与 `App.test.tsx` 同步断言 100% 通过）：
  - 方案（无阻塞覆盖式揭幕）：点击 tab 瞬间同步切换 `channel` 并 `scrollTo(0, 0)`，同时激活 `.channel-wipe--run` 盖住新频道 1 帧后从左向右迅速扫开：
    - `0%`: `transform: scaleX(1); transform-origin: right; opacity: 1;`
    - `100%`: `transform: scaleX(0); transform-origin: right; opacity: 1;`
    - 时长：`380ms`，缓动：`cubic-bezier(0.76, 0, 0.24, 1)`。
    - 右边缘（收拢前沿）带一条 `2px` 宽的 `--day1-red`（`#D92B2B`）锐利光刃线（纯实色，无 blur 晕染）。
- `prefers-reduced-motion: reduce`：跳过 `.channel-wipe`，直接瞬切。

---

### 3.4 图片与卡片悬停微交互

严格统一全站悬停反馈参数，杜绝各组件乱写不同数值：

| 元素类型 | 悬停态变换 | 时长与曲线 | 禁止项 |
|---|---|---|---|
| **项目截图 / 照片画框** | 外框边线 `var(--line)` → `var(--line-strong)`；框内 `<img>` `transform: scale(1.025)`；右下角直角标识「放大查看」`opacity: 0 → 1` | `280ms cubic-bezier(0.22, 1, 0.36, 1)` | 禁止 3D `rotateX/rotateY` 倾角、禁止玻璃反光扫光、禁止彩色大阴影扩散 |
| **按钮 / 交互操作条** | `transform: translateY(-2px)`；实心按钮白度提亮至 `#FFFFFF`；线框按钮边线升至 `rgb(240 239 234 / 52%)`、底色 `rgb(240 239 234 / 6%)` | `180ms cubic-bezier(0.22, 1, 0.36, 1)` | 禁止蓝色/彩色 `box-shadow` 发光雾晕 |
| **目录行 / 笔记折叠行** | 顶底边线提亮，左侧 `2px` `--day1-red` 指示短条从 `scaleY(0) → scaleY(1)` 弹出，整体 `translateX(0)`（不乱抖） | `200ms cubic-bezier(0.22, 1, 0.36, 1)` | 禁止整行缩放跳动 |
| **文本链接 / Contact 邮箱** | 底部 `1px`（邮箱 `2px`）下划线从左画出（邮箱用 `--day1-red`，正文链接用 `--accent`） | `260ms cubic-bezier(0.22, 1, 0.36, 1)` | 禁止颜色闪烁 |

---

### 3.5 实现技术取舍（CSS Keyframes vs WAAPI vs Canvas）

| 场景 | 选定技术 | 理由 |
|---|---|---|
| **Portal 24 块瓷砖展开 / Hero 4 条揭示 / 频道切换幕布 / 悬停缩放 / 白鸽呼吸** | **纯 CSS `@keyframes` + CSS Custom Properties** | 全程跑在 GPU Compositor 线程（仅 `transform` / `opacity` / `clip-path`），零外部依赖、零 JS 帧调度开销，且 `@media (prefers-reduced-motion: reduce)` 原生一行兜底。 |
| **Hero 微视点跟随** | **原生 `requestAnimationFrame` + `IntersectionObserver`** | 仅在 `pointer: fine` 且首屏可见时按需启动，趋近目标（`<0.001`）立即停帧，绝不空转。 |
| **LifeGate / StudyGate / ThoughtsGate** | **纯 CSS + 真实摄影素材 + 极简 DOM 状态**（**废弃原有 3 个 Canvas 2D**） | 原有 3 个 Canvas 既吃 CPU/内存又呈现塑料程序几何画风；换成真实摄影素材 + CSS 切口动效后，帧率拉满且美学层级跃升两档。 |
| **Gate.tsx（技术频道开场）** | **保留 Canvas 2D + Web Worker SHA-256** | 硬约束保留机制；`network.ts` 已有优化基础，确保不可见/收拢后立刻停止 rAF。 |
| **WAAPI（Web Animations API）** | **不作为必需项** | 当前所有单次进场与交互均可用 CSS class + 变量声明式表达，在 Vitest + jsdom 测试环境下零 polyfill 风险。 |

---

## 4. 四张封面图的具体用法、裁切与动画

严格遵守原则：**图不配解说**（所有图片下方绝不加解释性小字）；**不出现 Asen 名字、歌词、专辑名**；**控制分辨率放大比**，防止小图拉糊。

| 素材文件 | 原始尺寸 | 全站角色 | 落点位置 | 精确裁切与处理 | 专属动画规格 |
|---|---|---|---|---|---|
| **`/covers/rooftop.webp`** | `1192×1164`（全场唯一高清大图） | **核心主视觉**（县城蓝 + 屋顶少年 + 白瓷砖建筑） | 1. **Portal 默认/技术频道满屏底图**<br>2. **技术频道 `Hero.tsx` 满屏压图背景**<br>3. **生活频道 `LifeView` 首屏**（局部街角路牌暖调变体） | • **Portal & Tech Hero（PC）**：`object-fit: cover; object-position: 50% 26%; transform: scale(1.06)`（放大 6% 并将焦点上移，完整保留屋顶人物、大片县城蓝天、白瓷砖立面与右下「前胜路」路牌，同时把**左下角 Parental Advisory 标自然裁出视口之外**）。<br>• **手机端竖屏**：`object-position: 40% 22%`（人物居上半屏黄金点）。<br>• **Life 首屏变体**：`object-position: 86% 82%; transform: scale(1.24); filter: sepia(0.14) contrast(1.05) brightness(0.78)`，聚焦白瓷砖与路牌街角氛围，与 Tech Hero 形成视觉区分。 | • **Portal**：`6×4` 白瓷砖平铺展开（见 3.1 节，总时长 `1002ms`，只播一次）。<br>• **Hero**：4 条竖向胶片幕帘依次掀开（`0/65/130/195ms`，`520ms`）+ 图像缓慢落焦 `scale(1.10) → 1.06`（`950ms`），只播一次；桌面端 `±6px` 极轻视点跟随。 |
| **`/covers/doves.webp`** | `506×508`（纯黑 `#000` 底高对比黑白双鸽） | **核心精神视觉**（自由、夜黑、高对比黑白） | 1. **Portal 悬停「感悟」频道满屏底图**<br>2. **`ThoughtsGate` & `ThoughtsView` 首屏核心视觉**<br>3. **`Contact.tsx` 全站底部收尾右后方视觉锚点** | • **无缝融黑秘技**：容器底色 `#040506` / `#000`，图片设置 `mix-blend-mode: lighten`（或 `screen`）+ `filter: contrast(1.08)`，纯黑背景 100% 融化消失，两只白鸽像直接悬在夜空里，**零矩形画框边界**！<br>• **尺寸上限**：最大渲染宽度 `min(540px, 44vw)`（不超过原图 1.07×，保持锐利无锯齿）；手机端 `min(260px, 70vw)`。 | • **进场（只播一次）**：从左下飞行起点 `translate3d(-22px, 18px, 0) scale(0.95); opacity: 0` 飞入至 `translate3d(0, 0, 0) scale(1); opacity: 0.92`，时长 `880ms`，缓动 `cubic-bezier(0.22, 1, 0.36, 1)`。<br>• **静息循环（遵守三律）**：周期 `3.6s`（在 `2.5–4s` 规范内），`translate3d(0,0,0) ↔ translate3d(4px,-7px,0)` + `scale(1) ↔ scale(1.018)`，`ease-in-out infinite alternate`；`prefers-reduced-motion: reduce` 下静止且保持 `opacity: 0.92`。<br>• **悬停反馈**：在 Contact / Thoughts 首屏容器悬停时 `scale(1.03)` + `brightness(1.08)`（`300ms`）。 |
| **`/covers/portrait.webp`** | `334×328`（夜间闪光灯金发少年） | **全站站长头像** | 1. **`Nav.tsx` 左上角常驻头像**<br>2. **`About.tsx` 左栏编辑部档案照** | • **Nav 头像形状与尺寸**：**硬朗方形微切角（`border-radius: 3px`）**，PC `32×32px`，手机 `28×28px`，极窄 320px `26×26px`；外框 `1px solid var(--line-strong)`，右下角叠一枚 `6×6px` 直角 `--day1-red`（`#D92B2B`）状态点（带 `1px solid var(--bg)` 描边）。<br>• **About 档案照**：`72×72px`（手机 `56×56px`），同样 `border-radius: 3px` + `1px solid var(--line-strong)`。<br>• **精确裁切（必做）**：`object-fit: cover; object-position: 54% 22%; transform: scale(1.18)`——面部与金色刺猬头精准居中，**100% 裁除左下角 Parental Advisory 标**。<br>• **尺寸红线**：全站任何位置严禁放大超过 `96×96px`。 | • **Nav 悬停**：边框由 `var(--line-strong)` 提亮为 `#F0EFEA`，头像内图 `scale(1.18) → scale(1.22)`（`220ms`），点击平滑回顶。 |
| **`/covers/stage.webp`** | `330×332`（黑白舞台、人群举手、中央含红色旧字） | **辅助氛围素材**（高对比黑白现场能量 + DAY 1 红来源） | 1. **`LifeGate.tsx` 暗室快门开场氛围底图**<br>2. **Portal 悬停「生活」频道时的右下方暗室局部叠印层**（与暗场底融合，不拉满全屏） | • **规避旧字与防糊化硬规则（极其关键）**：原图正中（垂直 `40%–56%`）印有红色「ASEN」与白色「DAY 1」字样，且分辨率仅 `330px`。因此：**① 严禁无裁切全屏裸放**；**② 只裁取画面底部人群举手剪影局部**（`object-fit: cover; object-position: 50% 94%; transform: scale(1.45)`，或用 `clip-path` / 顶部深黑渐变遮罩从 `0%–55%` 压至 `rgb(4 5 6 / 96%)` 完全隐去中央旧字）；**③ 转为高对比纯黑白颗粒氛围**（`filter: grayscale(1) contrast(1.22) brightness(0.58)`），最大显示容器宽不超过 `480px`，配合静态胶片颗粒掩盖低分辨率像素感。 | • **LifeGate 开场**：快门开合揭示（`clip-path: inset(48% 0 48% 0) → inset(0 0 0 0)`，`520ms cubic-bezier(0.76, 0, 0.24, 1)`，一次播完），定格后无多余闪烁。<br>• **Portal 悬停「生活」**：从底部抬升 `translateY(12px) → 0` + `opacity: 0 → 0.55`（`340ms`），仅作为暗夜人群剪影气氛衬底。 |

> **Portal 四频道封面联动总表**：
> - `03 技术（TECH，默认）`：`rooftop.webp` 全幅标准构图（蓝天 + 屋顶少年 + 白瓷砖）
> - `04 感悟（THOUGHTS）`：纯黑 `#040506` + `doves.webp` 双白鸽右中悬停（`mix-blend-mode: lighten`）
> - `01 生活（LIFE）`：`rooftop.webp` 路牌街角暖调局部 + 右下角 `stage.webp` 黑白人群举手剪影暗层（隐藏旧字）
> - `02 学习（STUDY）`：`rooftop.webp` 建筑白瓷砖网格特写（`object-position: 92% 38%; filter: grayscale(0.88) contrast(1.18) brightness(0.42)`）+ 极细 1px 县城蓝坐标轴（呼应结构化工程与建筑秩序，不出现糊图）

---

## 5. 「AI 塑料味」反面清单（逐组件点名诊断）

| 组件 | 现有代码里的「AI 塑料味」病灶 | 重构后的具体改法 |
|---|---|---|
| **`src/index.css`** | 1. `.text-sheen` 金属灰渐变标题字（PPT 艺术字感）；<br>2. `--bg: #0e121a` 蓝靛底 + `--accent: #a9bdff` 冰紫蓝 + `--hue-thoughts: 176 154 242` 薰衣草紫；<br>3. 全站 `.btn` 统一 `border-radius: 999px` 大药丸 + 蓝色发光投影。 | 1. 废除渐变文字，全站标题用纯纸白 `#F0EFEA` 思源宋体 `900`；<br>2. 更换为夜黑 `#08090B` + 纸白 `#F0EFEA` + 县城蓝 `#46769B` + DAY 1 红 `#D92B2B`，清空所有紫色；<br>3. 按钮改为 `border-radius: 2px` 硬朗直角实心/1px 线框，零发光外阴影。 |
| **`Portal.tsx` + `Portal.css`** | 1. 两团径向霓虹光斑（`.portal__light`）+ 淡出方块背景网格；<br>2. 居中 2×2 四张圆角 `14px` 玻璃渐变卡 + 左侧彩色发光条 + 4 个装饰性小几何 SVG 图标；<br>3. 无任何摄影画面，像 SaaS 后台选择器。 | 1. 改为 `100vw × 100dvh` 满屏 `rooftop.webp` 胶片封面；<br>2. 加入 `6×4` 白瓷砖平铺展开入场动效（1.0s 一次播完）；<br>3. 删除 4 张圆角玻璃卡与 4 个装饰 SVG，改为贴底 4 等分硬朗编辑部目录条（顶 1px 线 + DAY 1 红激活标），悬停硬切满屏封面。 |
| **`Hero.tsx` + `Hero.css` & `ChannelHero.tsx`** | 「手电筒照亮背景网格」鼠标跟随大光斑（`.hero__light` + `.hero__grid`）——过去两年 AI 生成个人站最泛滥的视觉套路，空洞无个人辨识度。 | 删光手电筒网格与彩色雾晕；改为 `100dvh` 全屏出血摄影压底 + 静态胶片颗粒 + 压字对比度遮罩 + 思源宋体 900 左下大字 + 路牌式坐标块 + 4 条竖向切口单次入场。 |
| **`Nav.tsx` + `Nav.css`** | 1. 中间悬浮 `999px` 胶囊大轨道包 4 个彩色发光小胶囊；<br>2. 右侧又是胶囊「门扉」按钮；<br>3. 无头像，且 `<360px` 直接 `display: none` 藏掉 Logo。 | 1. 取消所有胶囊外壳，4 频道改纯文本平铺 + 底部 `2px` DAY 1 红激活短线；<br>2. 左侧接入 `portrait.webp` 方形头像（`32px`/`28px`）+ 红点状态标；<br>3. `<360px` 保留头像作为回顶标识，绝不消失。 |
| **`Projects.tsx` + `Projects.css`** | 1. `animation-timeline: view()` 驱动的 3D 滚动翻转（`rotateX(26deg) rotateY(-7deg) translateY(110px)`）——违反动效三律，滚动歪斜塑料；<br>2. JS 鼠标 3D 倾斜（`stage__tilt`）+ 玻璃表面扫光（`::after`）+ 双层夸张彩色投影；<br>3. 试玩按钮与 Demo 控件全是圆滚滚胶囊。 | 1. 彻底删除滚动驱动位移/3D 翻转与 `IntersectionObserver` 的 3D 倾角；<br>2. 彻底删除 JS 3D Tilt 与玻璃扫光，改为沉稳直角 `2px` 展框 + 悬停内图 `scale(1.025)`；<br>3. 保留极克制 `--hue-*` 底部微光（不透明度降至 `0.18`）；<br>4. Demo 面板与按钮改为 `2px` 直角硬朗工程仪表风格；Lightbox 去除图下多余 alt 重复解说。 |
| **`About.tsx` + `About.css`** | 3 张圆角 `14px` 玻璃卡片（每张左边竖着不同颜色的发光条）+ 一堆彩色描边药丸标签（`.about__tag` `999px`）——标准 AI 简历模板。 | 改为瑞士编辑部纯 1px 实线网格：左栏含 `portrait.webp` 档案照与身份注记，右栏为无底色无圆角的 3 行编年细线表 + 3 列事实表（标签改为直角街道牌小框或等宽 `·` 列表）。 |
| **`Contact.tsx` + `Contact.css`** | 底部升起大团模糊雾光（`.contact::before`）+ 包着邮箱的圆角玻璃展卡（`.contact__card`）+ 3 个彩色胶囊按钮 + 金属渐变邮箱。 | 删掉雾光与玻璃卡；纯夜黑 `#040506` 底上右后方无缝融黑放入 `doves.webp` 白鸽（带 3.6s 缓升微动），左侧直接顶格放大纯纸白思源宋体 900 邮箱（悬停画 2px DAY 1 红下划线）+ 3 枚直角线框按钮。 |
| **`LifeGate` / `StudyGate` / `ThoughtsGate` + `ThemeGate.css`** | 1. 三套 Canvas 2D 画的抽象霓虹几何（假胶片暖渐变方块、荧光绿节点图、薰衣草紫粒子圈）塑料且耗性能；<br>2. 紫色圆角玻璃引用卡（`.tgate__quote-card`）；<br>3. 中线彩色霓虹发光裂缝（`.tgate__seam`）。 | 1. 废弃这 3 个抽象 Canvas，改用真实摄影（`stage.webp` 局部 / `rooftop.webp` / `doves.webp`）+ 印刷排版与纯 CSS 切口动效；<br>2. 彻底去掉紫色与圆角玻璃框；<br>3. 退场裂缝改为 `1px` 锐利白/红实线（零 `box-shadow` 霓虹光晕），保留已有按键（`Enter` / `←` `→`）与按钮契约。 |
| **`LifeView` / `StudyView` / `ThoughtsView` + `ChannelViews.css`** | 1. 全套复制 `14px` 玻璃圆角卡 + 左侧彩条 + 胶囊筛选条；<br>2. `LifeView` 没放照片时画一团彩色径向渐变冒充胶片图；<br>3. `ThoughtsView` 满屏薰衣草紫高亮。 | 1. 筛选条改为直角底线 Tab（激活 2px DAY 1 红）；<br>2. `LifeView` 无图卡片改为纯黑高对比印刷底片索引卡（不画假渐变），网格用 `1px` 实线构成联系表；<br>3. `StudyView` 进度条改 `2px` 直角实线，笔记改细线折叠行；<br>4. `ThoughtsView` 清空紫色，改用纸白 + DAY 1 红编号与纯细线杂志目录。 |

---

## 6. 组件级改造清单（对照 `brief.md` 第 4 节）

> **契约保底提醒**：保留单页状态机（`portal → gate → lifting → done`）、`sessionStorage`（`dai.entered` / `dai.receipt` / `dai.channel`）、URL `?space=` 参数，以及所有组件既有无障碍角色与键盘快捷键，确保测试套件改动最小、全绿通过。

| 模块 | 文件 | 改造等级 | 具体改造摘要 |
|---|---|---|---|
| **设计系统** | `src/index.css`、`src/App.css` | **重写** | 更新 `:root` 色板（夜黑/纸白/县城蓝/DAY1红，清紫）、字体与编号辅助类（`.idx-head`、`.street-sign`、`.film-grain`）、全局直角 `--radius: 2px`、统一 `.btn` 为直角实心/线框；移除 `.text-sheen` 金属渐变；新增 `.channel-wipe` 过场样式。 |
| **四选一门扉** | `src/components/Portal.tsx` + `Portal.css` | **重做** | 满屏 `100dvh` 胶片画布 + `6×4`（手机 `3×5`）CSS Grid 瓷砖平铺展开动画 + 底部 4 栏硬朗目录条 + 悬停硬切 4 频道封面图；移除装饰 SVG 与圆角卡；**保留** `role="list"` / `role="listitem"` / `.portal__card-title`、数字键 `1–4`、`initialChannel` 聚焦与「直接进入{频道}」按钮契约。 |
| **技术频道开场** | `src/components/Gate.tsx` + `Gate.css`（+ `network.ts` / `chain.ts` / `sha256.ts` / `mine.worker.ts`） | **机制保留，样式对齐** | **玩法、文案结构、挖矿算法与交互全部保留**；仅在 `Gate.css` 中将底色同步为 `#040506`，`--glow` 校准为县城浅蓝 `125 168 201`，`.block` 与 `.gate__chip` 圆角收敛至 `2px–3px` 去玻璃化，`mine-pulse` 周期调为 `2.6s` 符合动效三律。 |
| **生活/学习/感悟开场** | `src/components/LifeGate.tsx`、`StudyGate.tsx`、`ThoughtsGate.tsx`、`ThemeGate.css` | **重做** | 移除 3 个 Canvas 2D 抽象绘图与薰衣草紫：<br>• `LifeGate`：暗室快门揭示 `stage.webp`（底部人群裁切、遮旧字）+ 35mm 编号胶片条，支持 `←/→` 切 4 帧底片；<br>• `StudyGate`：纯黑 1px 瑞士坐标矩阵 + 4 主线脉冲高亮（县城蓝/青灰），支持 `←/→` 切 4 主线；<br>• `ThoughtsGate`：纯黑 `#040506` + `doves.webp` 白鸽飞入显影 + 宋体 600 单句居中，支持 `←/→` 切 4 句短札。<br>**保留** `Enter` 进入、`onLift` / `onDone` / `onBackToPortal` 及「切换入口 / 直接进入 / 进入{频道}」按钮契约。 |
| **导航** | `src/components/Nav.tsx` + `Nav.css` | **重做** | 左侧加入 `portrait.webp` 方形头像（`32px` PC / `28px` 手机，`object-position: 54% 22%; scale(1.18)` + `6px` 红点）+ `Dai`；中间 4 频道 tab 去胶囊外壳改平铺文本 + 2px DAY 1 红底线；右侧保留章节锚点与直角边框「门扉」按钮；320px 保留头像绝不隐藏；**保留** `role="tablist"` / `role="tab"` / `aria-selected` / `.nav--scrolled` / `.nav__link--active` 测试契约。 |
| **技术首屏 & 频道首屏** | `src/components/Hero.tsx`、`ChannelHero.tsx`、`Hero.css` | **重做** | 废除手电筒光场网格；改为 `100dvh` 满屏出血摄影底图（支持按频道注入底图与裁切焦点）+ 静态胶片颗粒 + 对比度遮罩 + 4 条竖向切口一次入场 + 左下宋体 900 逐行升起 + 右上路牌坐标块 + 底部 1px 线与双直角按钮；保留 `data-intro="hold"` 暂停机制。 |
| **项目展厅** | `src/components/Projects.tsx` + `Projects.css` | **重排版式** | 废除 `animation-timeline: view()` 滚动 3D 翻转与 JS 3D Tilt/玻璃扫光；改用 1px 实线分隔的等边展台、直角 `2px` 展框、克制 `--hue-*` 底部微光（不透明度 `0.18`）、框内 `scale(1.025)` 悬停反馈；Lightbox 改为纯黑无模糊重压、删去图片下方冗余 alt 解说文字；**保留** `01 / 03` 编号、`.stage__name`、Lightbox 焦点管理/Esc 与双 Demo 按需挂载切换。 |
| **交互演示组件** | `CodePanel.tsx`、`ClaudeGuiDemo.tsx`、`QuickTranslateDemo.tsx` | **保留功能，外壳对齐** | 功能逻辑零改动；所有内部圆角从 `10px/999px` 改为 `2px` 直角工程仪表风，边框对齐 `--line-solid`，手机端所有按钮热区统一升至 `min-height: 44px`，配色同步新 `--hue-qt` / `--hue-cc` / `--hue-ds`。 |
| **关于** | `src/components/About.tsx` + `About.css` | **重做** | 废除圆角玻璃里程碑卡与胶囊标签；改为左栏（标题 + `72×72px` `portrait.webp` 档案照 + 等宽身份注记）+ 右栏（3 行 1px 细线编年列表 + 3 列纯线框事实表，直角标签），零圆角、零发光条。 |
| **联系与页脚** | `src/components/Contact.tsx` + `Contact.css` | **重做** | 废除底部彩雾与玻璃展卡；纯黑 `#040506` 底右侧无缝融黑放置 `doves.webp`（带入场飞入 + `3.6s` 呼吸浮升），左侧顶格大号纯纸白思源宋体 900 邮箱（悬停 2px DAY 1 红下划线）+ 3 枚直角线框按钮；页脚保持等宽细线一行，**保留**挖矿凭证、`copyEmail`、`onReplay`、`onOpenPortal` 全部行为。 |
| **频道内容视图** | `LifeView.tsx`、`StudyView.tsx`、`ThoughtsView.tsx`、`ChannelViews.css` | **重排版式** | 废除圆角玻璃卡、假渐变占位图、胶囊筛选与薰衣草紫；统一改为底线筛选 Tab、1px 联系表/细线折叠目录/纯黑底片索引卡，严格遵守「图不配解说」与等边对齐；数据结构保持向后兼容（文案内容以 `copy-spec.md` 为准）。 |
| **频道元数据** | `src/data/channels.ts` | **微调配合** | 保持 `ChannelId`、`CHANNEL_ORDER`、`hueVar`、`sections` 字段结构兼容；可补充可选的封面映射元数据字段供 Portal 与 ChannelHero 复用，文案改写以 `copy-spec.md` 为准。 |
| **测试套件** | `src/*.test.*` | **回归验证** | 优先保持既有 DOM/ARIA 契约使 80+ 用例直接全绿；若因移除 `ThemeGate` Canvas 或调整 Lightbox 说明导致个别断言变更，由工程/测试侧同步更新并确保 `npm run lint && npm test && npm run build` 全部通过。 |
