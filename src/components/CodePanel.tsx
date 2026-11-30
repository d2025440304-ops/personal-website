import type { ReactNode } from 'react'

/**
 * 代码面板
 * 原样展示 DataStructure_Employment 仓库里三路快排的划分循环（Sort.c 第 264–288 行，只去掉了函数体的一层缩进），
 * 用一个极简的正则做语法着色：注释、关键字、函数名三类就够了，不引入高亮库。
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

function CodePanel() {
  return (
    <figure className="frame code">
      <figcaption className="code__file">{FILE}</figcaption>
      <pre className="code__body">
        <code>
          {LINES.map((line, i) => (
            <span className="code__line" key={i}>
              <span className="code__no" aria-hidden="true">
                {FIRST_LINE + i}
              </span>
              {highlight(line)}
              {'\n'}
            </span>
          ))}
        </code>
      </pre>
    </figure>
  )
}

export default CodePanel
