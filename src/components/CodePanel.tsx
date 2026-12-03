import { useEffect, useMemo, useState, type ReactNode } from 'react'

/**
 * 代码面板 + 三路快排交互演示
 * 原样展示 DataStructure_Employment 仓库里三路快排的划分循环（Sort.c 第 264–288 行，只去掉了函数体的一层缩进），
 * 用极简正则做语法着色；下方附一条含重复元素的数组，可以运行、单步或随机生成新数组，同步高亮对应的 C 代码行。
 * 窄屏下数组条前置紧贴控制栏，默认只展示当前激活行或前 6 行预览，支持一键展开完整源码。
 */

const FILE = 'C_Data_Structures/7.Sort/Sort.c'
const FIRST_LINE = 264

const SOURCE = `while (i <= gt)
{
  if (a[i] < key)
  {
    // 把 a[i] 换到 < key 区间末尾，lt 区间扩大
    Swap(&a[i],&a[lt]);
    lt++;
    i++;
  }
  else if (a[i] > key)
  {
    // 把 a[i] 换到 > key 区间开头，gt 区间扩大
    // 注意：i 不递增，因为换过来的 a[gt] 还没检查过
    Swap(&a[i],&a[gt]);
    gt--;
  }
  else  // a[i] == key
  {
    i++;
  }
}

// 递归时跳过 = key 部分
QuickSort3Way(a,left,lt-1);
QuickSort3Way(a,gt+1,right);`

const LINES = SOURCE.split('\n')

// 依次匹配：行尾注释 | 关键字 | 紧跟左括号的标识符（函数调用）
const TOKEN = /(\/\/.*$)|\b(while|if|else|int|void|return)\b|\b([A-Za-z_]\w*)(?=\()/g

/** 把一行源码切成带着色 class 的片段 */
function highlight(line: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const m of line.matchAll(TOKEN)) {
    const start = m.index
    if (start > last) out.push(line.slice(last, start))
    const kind = m[1] ? 'comment' : m[2] ? 'keyword' : 'fn'
    out.push(
      <span className={`code__${kind}`} key={start}>
        {m[0]}
      </span>,
    )
    last = start + m[0].length
  }
  if (last < line.length) out.push(line.slice(last))
  return out
}

// 25 行源码的着色结果只与源码有关，模块加载时算一次，避免每次渲染重复跑正则 matchAll
const HIGHLIGHTED_LINES = LINES.map(highlight)

type TraceStep = {
  arr: number[]
  lt: number
  i: number
  gt: number
  /** 当前步骤对应的源码行号（264–288） */
  lines: number[]
  /** 与 lines 等价的集合，激活行检查从 O(k) 降到 O(1) */
  lineSet: ReadonlySet<number>
  /** 这一步刚发生交换的两个下标 */
  swapped: [number, number] | null
  note: string
  done: boolean
}

/** 造一个 TraceStep：lines 与 lineSet 一次建好 */
function stepOf(
  arr: number[],
  lt: number,
  i: number,
  gt: number,
  lines: number[],
  swapped: [number, number] | null,
  note: string,
  done: boolean,
): TraceStep {
  return { arr, lt, i, gt, lines, lineSet: new Set(lines), swapped, note, done }
}

const DEFAULT_ARRAY = [4, 6, 2, 4, 7, 4, 1, 4, 3]

/** 生成含 3~4 个与 key 相等重复元素的 9 位随机数组 */
function makeRandomArray(): number[] {
  const key = 3 + Math.floor(Math.random() * 4) // 3..6
  const dupCount = 2 + Math.floor(Math.random() * 2) // 再放 2~3 个等于 key 的元素（加上首元素共 3~4 个）
  const rest: number[] = []
  for (let k = 0; k < dupCount; k++) rest.push(key)
  while (rest.length < 8) {
    const v = 1 + Math.floor(Math.random() * 9)
    if (v !== key) rest.push(v)
  }
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[rest[i], rest[j]] = [rest[j], rest[i]]
  }
  return [key, ...rest]
}

/** 按上面展示的同一段三路快排逻辑，预先生成每一步状态 */
function buildSteps(initial: number[]): TraceStep[] {
  const a = [...initial]
  const key = a[0]
  let lt = 0
  let i = 0
  let gt = a.length - 1
  const out: TraceStep[] = [
    stepOf([...a], lt, i, gt, [], null, `key = ${key}，点「运行」或「单步」看三路划分`, false),
  ]

  while (i <= gt) {
    const val = a[i]
    if (val < key) {
      const pair: [number, number] = [i, lt]
      ;[a[i], a[lt]] = [a[lt], a[i]]
      lt++
      i++
      out.push(
        stepOf(
          [...a],
          lt,
          i,
          gt,
          [266, 269, 270, 271],
          pair[0] === pair[1] ? null : pair,
          `${val} < ${key}，换到左侧区间，lt 与 i 同步右移`,
          false,
        ),
      )
    } else if (val > key) {
      const pair: [number, number] = [i, gt]
      ;[a[i], a[gt]] = [a[gt], a[i]]
      gt--
      out.push(
        stepOf(
          [...a],
          lt,
          i,
          gt,
          [273, 277, 278],
          pair[0] === pair[1] ? null : pair,
          `${val} > ${key}，换到右侧区间，gt 左移、i 留原位复查`,
          false,
        ),
      )
    } else {
      i++
      out.push(
        stepOf([...a], lt, i, gt, [280, 282], null, `${val} == ${key}，留在中间区间，i 右移`, false),
      )
    }
  }

  out.push(
    stepOf(
      [...a],
      lt,
      i,
      gt,
      [287, 288],
      null,
      `划分完成：中间 ${gt - lt + 1} 个等于 ${key} 的元素不再递归`,
      true,
    ),
  )
  return out
}

const PLAY_INTERVAL_MS = 850

function zoneOf(idx: number, s: TraceStep): 'lt' | 'eq' | 'gt' | 'raw' {
  if (idx < s.lt) return 'lt'
  if (idx > s.gt) return 'gt'
  if (idx < s.i) return 'eq'
  return 'raw'
}

function pointersAt(idx: number, s: TraceStep): string[] {
  const tags: string[] = []
  if (idx === s.lt) tags.push('lt')
  if (!s.done && idx === s.i) tags.push('i')
  if (idx === s.gt) tags.push('gt')
  return tags
}

function CodePanel() {
  const [seedArr, setSeedArr] = useState<number[]>(DEFAULT_ARRAY)
  const steps = useMemo(() => buildSteps(seedArr), [seedArr])
  const [stepIdx, setStepIdx] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [expanded, setExpanded] = useState(false)

  const current = steps[stepIdx] ?? steps[0]
  const atEnd = stepIdx >= steps.length - 1
  const stepping = current.lines.length > 0

  // updater 保持纯函数（StrictMode 会 double-invoke）：到末步返回同值，
  // 停表交给下面的 effect，避免把 setPlaying 副作用塞进 updater
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      setStepIdx((prev) => (prev >= steps.length - 1 ? prev : prev + 1))
    }, PLAY_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [playing, steps.length])

  useEffect(() => {
    if (playing && atEnd) setPlaying(false)
  }, [playing, atEnd])

  const togglePlay = () => {
    if (playing) {
      setPlaying(false)
      return
    }
    if (atEnd) setStepIdx(0)
    setPlaying(true)
  }

  const nextStep = () => {
    setPlaying(false)
    setStepIdx((prev) => (prev >= steps.length - 1 ? 0 : prev + 1))
  }

  const reset = () => {
    setPlaying(false)
    setStepIdx(0)
  }

  const randomize = () => {
    setPlaying(false)
    setSeedArr(makeRandomArray())
    setStepIdx(0)
  }

  const panelClass = [
    'frame',
    'code',
    expanded ? 'code--expanded' : '',
    stepping ? 'code--stepping' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <figure className={panelClass}>
      <figcaption className="code__head">
        <span className="code__file">{FILE}</span>
        <div className="code__controls" role="group" aria-label="三路快排演示控制">
          <button
            type="button"
            className={`code__btn ${playing ? 'code__btn--active' : ''}`}
            onClick={togglePlay}
          >
            {playing ? '暂停' : atEnd ? '重播' : '运行'}
          </button>
          <button type="button" className="code__btn" onClick={nextStep}>
            单步
          </button>
          <button
            type="button"
            className="code__btn"
            aria-label="随机生成数组"
            onClick={randomize}
          >
            随机
          </button>
          <button
            type="button"
            className="code__btn"
            onClick={reset}
            disabled={stepIdx === 0 && !playing}
          >
            重置
          </button>
        </div>
      </figcaption>

      <pre className="code__body">
        <code>
          {HIGHLIGHTED_LINES.map((segments, idx) => {
            const lineNo = FIRST_LINE + idx
            const active = current.lineSet.has(lineNo)
            return (
              <span
                className={`code__line ${active ? 'code__line--active' : ''}`}
                data-preview={idx < 6 ? 'true' : undefined}
                key={lineNo}
              >
                <span className="code__no" aria-hidden="true">
                  {lineNo}
                </span>
                {segments}
                {'\n'}
              </span>
            )
          })}
        </code>
      </pre>

      <div className="code__fold">
        <button
          type="button"
          className="code__fold-btn"
          aria-expanded={expanded}
          onClick={() => setExpanded((e) => !e)}
        >
          {expanded ? '收起源码' : `展开完整源码（${LINES.length} 行）`}
        </button>
      </div>

      <div className="code__viz" aria-live="polite">
        <div className="code__cells">
          {current.arr.map((val, idx) => {
            const zone = zoneOf(idx, current)
            const ptrs = pointersAt(idx, current)
            const swapped = current.swapped?.includes(idx) ?? false
            return (
              <div
                className={`code__cell code__cell--${zone} ${swapped ? 'code__cell--swap' : ''}`}
                key={idx}
              >
                <span className="code__val">{val}</span>
                <span className="code__ptrs">{ptrs.join('/')}</span>
              </div>
            )
          })}
        </div>

        <div className="code__status">
          <span className="code__note">{current.note}</span>
          <span className="code__vars">
            <span className="code__var">lt={current.lt}</span>
            <span className="code__var">i={current.i}</span>
            <span className="code__var">gt={current.gt}</span>
          </span>
        </div>
      </div>
    </figure>
  )
}

export default CodePanel
