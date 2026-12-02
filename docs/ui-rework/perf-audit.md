# Q3 性能审计报告（2025-12）

> 范围：`Gate.tsx` 开场动画的全部热路径（`network.ts` 版面生成、`mine.worker.ts` 挖矿 Worker、`sha256.ts` 哈希、Canvas 停帧调度、`useHeroParallax.ts` 视差）以及构建产物体积。审计对象是工程侧已落地的 Q3 优化 commit（`521772a` 及其后续），本文记录审计结论、新增补丁、bundle 变化与回归测试。
> 验证三连：`npm run lint && npm test && npm run build` 全绿（207/207 tests）。

---

## 1. 审计结论：既有 Q3 改动无功能性缺陷

| 模块 | 审计点 | 结论 |
|---|---|---|
| `src/components/network.ts` 空间网格近邻 | 候选不足时的全量兜底、与暴力解法的一致性 | **通过**。截断条件 `(radius×180)² ≥ 第 n 近距离` 在数学上成立（环外任意点至少一轴坐标差严格大于 radius×180）；4 个固定种子 × 横竖屏与暴力最近邻逐边比对完全一致；30 个种子扫描确认 90px 节点间距不变量 |
| `src/components/network.ts` 撒点网格 | 3×3 邻格避让与暴力避让等价性 | **通过**。cell=90 时距离 <90 的点必落在 ±1 邻格内，等价于暴力 `peers.some(dist2 < 90²)` |
| `src/components/mine.worker.ts` | progress 节流 80ms、burst 固定 48、runToken 作废、terminate 路径 | **通过**。won 后消息流安静（200ms 窗口零新增）；新请求 token 打断旧循环；Gate effect cleanup 中 `worker.terminate()` 正确 |
| `src/components/sha256.ts` `toHex` | 手写查表 vs 参照实现 | **通过**。对照 Node `crypto.createHash('sha256')` 逐十六进制一致；`createPrefixHasher` 增量结果与一次性 `sha256` 一致（含 63/64/120 字节及多字节长前缀） |
| `src/components/Gate.tsx` rAF 停帧 | visibilitychange + IntersectionObserver + lift 后停帧 | **通过**。hidden 时不再排新帧、恢复可见后重启（有测试） |
| `src/components/useHeroParallax.ts` | transform 直写、IO 停帧、pointer:fine 门控 | **通过，附带一个小遗漏并已修复**：IO 回调在重新可见时只置标志不唤醒，滚动回首屏后需等下一次 pointermove 才恢复；已补 `wake()` |

## 2. 新增优化（commit `ee06035`）

| 文件 | 改动 | 原因 |
|---|---|---|
| `src/components/Projects.tsx` | `QuickTranslateDemo` / `ClaudeGuiDemo` 改为 `React.lazy` + `Suspense` | 两个试玩 demo 只在用户点开时挂载，代码不必进首屏主包；拆出 10.4 kB 独立 chunk，按需加载 |
| `src/components/useHeroParallax.ts` | IntersectionObserver 回调在 `isIntersecting` 恢复时调用 `wake()` | 修复滚动回首屏后视差要等下一次 pointermove 才恢复的问题；唤醒后若已收敛则一帧即停，不空转 |

未动的刻意留白：`CodePanel` 仍静态引入（它是无截图项目的默认展台，非按需组件）；`Gate.tsx` 不做懒加载（它是默认技术频道的开场，且状态机同步路径引入 Suspense 收益小、风险高）。

## 3. Bundle 体积

| 产物 | 优化前 | 优化后 |
|---|---|---|
| JS 主包 `index-*.js` | 314.94 kB（gzip 100.93 kB） | **306.58 kB（gzip 98.36 kB）** |
| 拆出的 demo chunk | — | `QuickTranslateDemo-*.js` 5.64 kB + `ClaudeGuiDemo-*.js` 4.76 kB（gzip 2.48 / 2.30 kB，按需加载） |
| `mine.worker-*.js` | 3.59 kB | 3.59 kB（未动） |
| CSS `index-*.css` | 310.41 kB（gzip 121.80 kB） | **310.41 kB（未变，原因见下）** |

**CSS 未能缩小的原因（查实结论）**：310 kB 中 153 kB 是 `@fontsource/noto-serif-sc` 600/900 的 `unicode-range` 元数据（202 个 `@font-face`），自有 CSS 源码仅 88 kB、无重复 keyframes、film-grain SVG 全站只内联一次（272 字节）。站点文案含 1115 个非 ASCII 字符，散布在约 38 个编号 CJK 子集 + latin 子集中——裁剪任何子集都会导致中文缺字，因此在「不破坏设计规格、不新增依赖」的约束下没有安全裁剪空间。gzip 侧该部分重复度高、压缩友好（121.8 kB）。

**JS 侧**：react/react-dom 占主包大头，无可删项；试玩 demo 是唯一明显可拆项，已拆。dist 中每个字体子集同时产出 woff + woff2（约 200 个文件），现代浏览器只下载 woff2，woff 是 fontsource 包内声明的历史包袱，不改依赖无法移除。

## 4. 新增回归测试（commit `6b45798`，`src/perf.test.ts`，16 例）

1. 空间网格近邻 vs 暴力最近邻连线集合一致（4 种子 × 横竖屏，固定种子可复现）
2. 撒点网格避让等价性：30 种子下节点间距恒 ≥90px
3. worker progress 推送被节流在 80ms 档（400ms 窗口 ≤8 条；若退回 45ms 档会有约 9 条，可被抓住）
4. worker won 后 runToken 作废、消息流彻底安静
5. `toHex(sha256(msg))` 对照 Node crypto（含空串/多字节/长消息）
6. `createPrefixHasher` 增量更新与一次性 `sha256(prefix+nonce)` 一致（含跨 64 字节块的长前缀与多字节前缀）
7. Gate 页面 hidden 时 rAF 停帧、恢复可见时重启
8. useHeroParallax：`pointer: coarse` 完全不启动 rAF；`pointer: fine` 时 pointermove 驱动 transform 直写、IO 不可见时停帧

既有 191 例全部保持全绿，未删除任何测试。

## 5. 验证命令输出摘要

- `npm run lint`：0 warnings / 0 errors（48 文件）
- `npm test`：16 files，**207 passed（207）**
- `npm run build`：✓ built；产物见 §3 表

## 6. 遗留性能风险

1. **CSS 体积瓶颈在字体子集元数据**（153 kB unicode-range），唯一可行的缩减方向是构建期按实际用字重新子集化，需要引入子集化工具链，与「不新增依赖」约束冲突，暂未做。
2. **woff 历史格式文件**随 fontsource 声明全部进入 dist，浏览器实际只取 woff2；清理需改动依赖层配置，暂未做。
3. **Gate 在页面 hidden 期间若恰逢 step 定时器触发**，会多排一帧即停（浏览器对 hidden 页面本就不派发 rAF，组件层也已停帧），影响可忽略。
4. worker 节流断言依赖真实计时，在极慢 CI 上只会更保守（数量更少），不会误红；但若未来有人把 `REPORT_MS` 调回 45ms，该测试会失败——这是刻意保留的回归哨兵。
