const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('zh', { granularity: 'word' }) : null

/**
 * 把一段文字切成「词组」，标点和空白并进前一个词，避免标点落到行首。
 * 不支持 Intl.Segmenter 的环境退化为逐字切分，等价于浏览器默认的中文断行。
 */
export function splitPhrases(text: string): string[] {
  if (!segmenter) return Array.from(text)
  const phrases: string[] = []
  for (const { segment, isWordLike } of segmenter.segment(text)) {
    if (!isWordLike && phrases.length > 0) phrases[phrases.length - 1] += segment
    else phrases.push(segment)
  }
  return phrases
}

/** 按句中标点切分句，标点留在本句末尾；拼回去与原文一致 */
export function splitClauses(text: string): string[] {
  return text.match(/[^，。；！？]+[，。；！？]*|[，。；！？]+/g) ?? []
}
