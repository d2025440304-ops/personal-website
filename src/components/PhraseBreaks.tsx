import { Fragment } from 'react'
import { splitClauses, splitPhrases } from './phrases'

/** 词与词之间插 <wbr>，配合 keep-all 只在词间折行 */
function Words({ text }: { text: string }) {
  return splitPhrases(text).map((phrase, i) => (
    <Fragment key={i}>
      {i > 0 && <wbr />}
      {phrase}
    </Fragment>
  ))
}

/**
 * 大标题的断行控制，配合 `.phrase-break`（word-break: keep-all）使用：
 * - 只在词与词之间留 <wbr> 断点，不会从「天空」「代码」这种词的中间折行；
 * - 有多个分句时每句包成 inline-block，优先在逗号后换行，放不下才在句内按词折。
 * 文本本身不变，复制和读屏都不受影响。
 */
export function PhraseBreaks({ text }: { text: string }) {
  const clauses = splitClauses(text)
  if (clauses.length < 2) return <Words text={text} />
  return clauses.map((clause, i) => (
    <span className="phrase-clause" key={i}>
      <Words text={clause} />
    </span>
  ))
}
