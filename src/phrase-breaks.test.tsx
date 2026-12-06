import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { PhraseBreaks } from './components/PhraseBreaks'
import { splitClauses, splitPhrases } from './components/phrases'

/**
 * 大标题按词断行：断点只落在词与词之间，标点跟着前一个词走，原文一个字都不能丢。
 */

afterEach(cleanup)

describe('splitPhrases', () => {
  it('不把双字词拆开，标点并入前一个词', () => {
    const phrases = splitPhrases('楼下的代码很长。')
    expect(phrases).toContain('代码')
    expect(phrases.at(-1)?.endsWith('。')).toBe(true)
    expect(phrases.some((p) => /^[，。]/.test(p))).toBe(false)
  })

  it('拼回去与原文一致', () => {
    for (const text of ['选一扇门，走进不同的角落', 'Hello, Dai 的小站', '']) {
      expect(splitPhrases(text).join('')).toBe(text)
    }
  })
})

describe('splitClauses', () => {
  it('按句中标点切分句，标点留在本句末尾', () => {
    expect(splitClauses('选一扇门，走进不同的角落')).toEqual(['选一扇门，', '走进不同的角落'])
    expect(splitClauses('楼下的代码很长。')).toEqual(['楼下的代码很长。'])
    expect(splitClauses('')).toEqual([])
  })
})

describe('PhraseBreaks', () => {
  it('只插 <wbr> 断点，文本节点和查询都不受影响', () => {
    render(
      <h1>
        <span data-testid="line">
          <PhraseBreaks text="楼顶的天空很宽，" />
        </span>
      </h1>,
    )
    const line = screen.getByTestId('line')
    expect(line.textContent).toBe('楼顶的天空很宽，')
    expect(screen.getByText('楼顶的天空很宽，')).toBe(line)
    expect(line.querySelectorAll('wbr').length).toBe(splitPhrases('楼顶的天空很宽，').length - 1)
  })

  it('多个分句各自包成 inline-block，优先在逗号后换行', () => {
    render(
      <h1>
        <PhraseBreaks text="选一扇门，走进不同的角落" />
      </h1>,
    )
    const clauses = [...document.querySelectorAll('.phrase-clause')].map((el) => el.textContent)
    expect(clauses).toEqual(['选一扇门，', '走进不同的角落'])
    expect(screen.getByRole('heading', { name: '选一扇门，走进不同的角落' })).toBeInTheDocument()
  })
})
