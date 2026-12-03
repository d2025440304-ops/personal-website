/**
 * 长标题只在下划线处换行。
 *
 * 早期用零宽空格（U+200B）实现，但读屏会把它念成停顿、复制时也会带进剪贴板；
 * `<wbr>` 是纯排版语义，不参与文本、不进入复制内容。
 */
function Breakable({ text }: { text: string }) {
  const i = text.indexOf('_')
  if (i === -1) return <>{text}</>
  return (
    <>
      {text.slice(0, i + 1)}
      <wbr />
      {text.slice(i + 1)}
    </>
  )
}

export default Breakable
