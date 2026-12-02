/**
 * 「感悟」频道内容数据
 * --------------------------------------------
 * 使用说明：
 *   日后想写新的随笔或加减句摘，只需要维护本文件中的两个数组：
 *   - THOUGHTS_ESSAYS：短札/随笔列表，点击即可在页面内展开全文段落。
 *   - THOUGHTS_FRAGMENTS：凝练短句卡片，其中前几条也会出现在「感悟」开场动画里。
 */

export const THOUGHTS_HERO = {
  lines: ['散场之后，', '把念头写清楚。'],
  lede: '写给自己看的长短笔记，留住那些做决定时的真实判断。',
  primaryLabel: '读札记',
  secondaryLabel: '看句摘',
}

export const THOUGHTS_TOPICS = ['全部', '秩序', '创作', '慢行'] as const
export type ThoughtsTopic = (typeof THOUGHTS_TOPICS)[number]

export type ThoughtEssay = {
  id: string
  num: string
  date: string
  topic: Exclude<ThoughtsTopic, '全部'>
  title: string
  lead: string
  paragraphs: string[]
}

export const THOUGHTS_ESSAYS: ThoughtEssay[] = [
  {
    id: 'essay-restraint',
    num: '01',
    date: '2026-11',
    topic: '秩序',
    title: '先把重复的小事做顺',
    lead: '翻译面板、会话保存、数组单测看起来无关，共同点都是每天都会重复。重复的事情如果每次都差一点，最后会耗掉很多注意力。',
    paragraphs: [
      '所以我现在更愿意先修最靠近手的环节：热键是否稳定、焦点有没有丢、失败之后能不能恢复。这里没有宏大架构，只有每天都能验证的顺手程度。',
      '把这些小问题修平，后面较大的设计才有地方放。秩序不是摆得整齐，而是下一次接手时不用重新猜。',
    ],
  },
  {
    id: 'essay-feedback',
    num: '02',
    date: '2026-09',
    topic: '创作',
    title: '先当一个不好对付的用户',
    lead: '这些项目最早都不是作品集条目，而是我自己每天会遇到的不顺手。因为自己是第一个用户，卡顿、丢焦点、崩溃都躲不过去。',
    paragraphs: [
      '给自己做工具的好处是反馈足够快：哪里慢了 200 毫秒、哪次输出少了一段、哪个按钮在单手操作时够不到，当天就能感觉到。',
      '这种直接反馈会逼着人补全细节。命令行能跑只是开始，真正每天敢用，才说明它扛得住琐碎场景。',
    ],
  },
  {
    id: 'essay-pace',
    num: '03',
    date: '2026-07',
    topic: '慢行',
    title: '卡住时先离开屏幕',
    lead: '有些问题不是当晚必须解决。脑子已经转不动的时候还硬坐在编辑器前，往往只会把错误越写越深。',
    paragraphs: [
      '现在遇到卡点，我会先把现象、输入和自己怀疑的方向记清楚，然后出门走一圈。回来之后，问题常常会缩小成一个可以验证的小实验。',
      '慢不是拖，而是给判断留出重新校准的时间。尤其在并发和状态机上，急着改代码通常比停下来复现更贵。',
    ],
  },
  {
    id: 'essay-depth',
    num: '04',
    date: '2026-05',
    topic: '秩序',
    title: '边界条件比名词更可靠',
    lead: '看懂一个概念只需要十分钟，但真正写出它的边界条件、异常分支和释放路径，才知道自己到底理解了多少。',
    paragraphs: [
      '这也是我愿意用 C 重写基础数据结构的原因。不是为了重复造轮子，而是把指针、容量、空表、单元素这些容易糊过去的地方逐个写出来。',
      '测试跑绿以后，概念才从书上的名词变成自己能调用的工具。',
    ],
  },
]

export type ThoughtFragment = {
  id: string
  quote: string
  context: string
  date: string
}

export const THOUGHTS_FRAGMENTS: ThoughtFragment[] = [
  {
    id: 'frag-1',
    quote: '功能少不是缺点，前提是留下的都可靠。',
    context: '整理翻译面板设置项',
    date: '2026-11',
  },
  {
    id: 'frag-2',
    quote: '修 bug 时先复现，再谈直觉。',
    context: '调试并发竞态',
    date: '2026-10',
  },
  {
    id: 'frag-3',
    quote: '能跑通的最小实验，比十页笔记更诚实。',
    context: '写完内存局部性实验',
    date: '2026-09',
  },
  {
    id: 'frag-4',
    quote: '走一圈回来，问题常常会缩小。',
    context: '夜行散步',
    date: '2026-08',
  },
  {
    id: 'frag-5',
    quote: '界面安静一点，手上的事就清楚一点。',
    context: '调整桌面工具布局',
    date: '2026-07',
  },
  {
    id: 'frag-6',
    quote: '把过程记下来，下次就不用从头猜。',
    context: '整理旧笔记',
    date: '2026-06',
  },
]
