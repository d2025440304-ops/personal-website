# UI 重构全局回归与质量审查

日期：2026-12-03  
基线：`0c2cf76..HEAD`（审查原 9 个提交；本轮新增测试与一处规格修正）

## 覆盖矩阵

| 模块 | 契约 | 测试文件/覆盖 |
|---|---|---|
| Portal | 频道顺序与描述、数字键 1–4、修饰键忽略、点击 `onSelect` 同步且仅一次、跳过当前焦点、hover/focus 同步焦点、reduced-motion 不挂载瓷砖 | `src/Portal.test.tsx` |
| App 状态机 | portal→gate→lifting→done、`dai.entered`/`dai.receipt`/`dai.channel` 记账、Receipt 损坏回退、URL `?space=` 初始化及非法值回退、频道切换更新 URL 并保留其他查询与 hash、重播开场/返回门扉 | `src/App.test.tsx` |
| 技术 Gate | 四个预挖块与链规则、访客区块 `index/hash/nonce/miner/bits` 完整性、按哈希重算与难度验证、进入按钮/Enter、索引导航 | `src/Gate.test.tsx`、`src/chain.test.ts`、`src/sha256.test.ts`、`src/mine.worker.test.ts`、`src/network.test.ts`、`src/perf.test.ts` |
| 主题开场 | 三门 reduced-motion ready、条目点击/方向键切换、按钮与 Enter 进入、直接进入、`onLift/onDone` 幂等、回门扉按钮 | `src/theme-gates.test.tsx` |
| Projects | Lightbox 开关、打开聚焦关闭按钮、Tab/Shift+Tab 限制、Esc/遮罩关闭、焦点归还、滚动锁定、demo 按需加载与切换状态 | `src/Projects.test.tsx` |
| Nav | tablist/tab 语义、roving tabindex、方向键/Home、频道回调、章节锚点、滚动态与频道切换后侦测 | `src/Nav.test.tsx` |
| 视觉/响应式辅助 | 关键断点及触控/a11y 回归约束 | `src/responsive-a11y.test.tsx` |

## 规格审查结论

- **设计规格**：新色板变量与频道色相符合规格；Portal 按桌面/平板/手机分别配置 6×4、4×4、3×5 瓷砖、裁切参数与 reduced-motion 路径存在；Hero、头像、白鸽的主要裁切/融合规则在样式中落实；导航及版式包含 1023/639/359px 断点和 safe-area 规则。Gate 仍保留 Canvas + Worker、区块链挖矿和离场入口。桌面浏览器中实际像素和 blend 效果未由 jsdom 验证。
- **文案规格**：Portal 标题、副文、频道描述和跳过文案匹配；About、Contact、Projects 与频道数据已按稿落地。感悟开场状态原为“思绪已定”，偏离规格指定“涟漪已定”，本轮已修复并加断言。主题 Gate 其余状态句与开场按钮保持频道语义。
- **交互/存储契约**：同步回调、频道切换、sessionStorage 命名及 URL 空间参数未发现破坏。Portal 门卡点击直接回调；跳过仍直达空间。Lightbox 的还焦、锁滚动和试玩懒加载均有回归覆盖。
- **性能审计既有取舍**：遵循 `perf-audit.md` 中的 demo 懒加载、视差唤醒和字体子集保留结论；未引入运行时依赖。

## 发现与修复

1. 感悟主题 Gate 标题与文案规格不同（“思绪已定”→“涟漪已定”），已修复。
2. 原回归集没有锁定非法 `?space=` 的回退和切换频道后保留其他 URL 参数/hash，本轮补入测试。
3. 原主题 Gate 测试未显式防止按钮、直接进入与 Enter 连续触发重复离场，本轮补入幂等断言；实现的同步 ref 保护通过。

## 验证摘要

- `npm run lint`：通过，oxlint 无 warning/error。
- `npm test`：17 个测试文件通过，**223/223 tests passed**。jsdom 会输出 `HTMLCanvasElement.getContext()` 未实现提示；Canvas 专项通过纯逻辑/Worker 测试覆盖。
- `npm run build`：通过，`tsc -b` 与 Vite build 成功；产物包含独立 QuickTranslate/ClaudeGui demo chunks。

## 遗留风险

- 需要真实浏览器实测 320px 下 `document.documentElement.scrollWidth <= innerWidth`；jsdom 不提供真实 CSS 布局测量。
- 需要 iOS Safari 检查地址栏动态高度、`100svh/100dvh` 与 safe-area inset 的组合表现。
- 需要真实浏览器确认 `mix-blend-mode: lighten` 的白鸽融黑边缘，以及低端设备上 Portal 多图层切片揭示的视觉/性能。
- 需要用键盘和屏幕阅读器复核主题 Gate 的 dialog 焦点边界；当前自动化覆盖按钮聚焦与离场契约，但不模拟完整辅助技术栈。

## 合并建议

**建议合并。** 自动化验证全绿，规格偏离已修正；上述遗留项属于真机/浏览器视觉验收，不阻断本次代码合并。
