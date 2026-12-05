/**
 * 「感悟」频道内容数据
 * --------------------------------------------
 * 使用说明：
 *   日后想写新的随笔或加减句摘，只需要维护本文件中的两个数组：
 *   - THOUGHTS_ESSAYS：短札/随笔列表，点击即可在页面内展开全文段落。
 *   - THOUGHTS_FRAGMENTS：凝练短句卡片。
 */

export const THOUGHTS_HERO = {
  kicker: '',
  lines: ['散场之后，', '把情绪写成句子。'],
  lede: '关于秩序、工具和节奏的笔记碎片，写给自己看。',
  primaryLabel: '读札记',
  secondaryLabel: '看句摘',
  bgImage: '',
  sectionTitle1: '札记',
  sectionIntro1: '写给自己看的判断与复盘，点开任意一篇可以读完。',
  sectionTitle2: '句摘',
  sectionIntro2: '零碎时刻记下的短句，按时间和场景留在这里。',
}

export const THOUGHTS_TOPICS = ['全部', '秩序', '创作', '慢行'] as const
export type ThoughtsTopic = string

export type ThoughtEssay = {
  id: string
  num?: string
  date?: string
  topic?: string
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
    title: '克制比堆满更难，也更耐用',
    lead: '刚开始做页面或写工具总想把所有本事都摆在第一屏，后来才发现真正让人愿意留下来的，往往是那些没放上去的东西。',
    paragraphs: [
      '写小工具时也是这样：一个热键弹出来的翻译窗，只要把原句、译文和语言切换摆对位置就够了，多塞一个无关面板，反而打断原本的专注。',
      '做完加法后再忍痛做减法，把多余的边框、不必要的动画和炫技删掉，剩下的结构才会自己站稳。',
    ],
  },
  {
    id: 'essay-feedback',
    num: '02',
    date: '2026-09',
    topic: '创作',
    title: '为自己解决真问题，是最好的起点',
    lead: '几乎所有坚持迭代下去的项目，最早都不是为了简历，而是某天自己用着别扭，顺手写了一个能顶上的小东西。',
    paragraphs: [
      '因为自己是第一个用户，所以哪里慢了 200 毫秒、哪里焦点丢了、哪次崩溃把写到一半的内容弄没了，都会立刻疼在自己身上。',
      '把自己的痛点真正修顺的过程，本身就会逼着你去补全工程里最容易被忽略的细节。',
    ],
  },
  {
    id: 'essay-pace',
    num: '03',
    date: '2026-07',
    topic: '慢行',
    title: '接受阶段性的“还没想清楚”',
    lead: '不是每一个问题都要当晚得出结论，有些卡住的架构或困惑，放过一晚、走一段路，反而自己松开了。',
    paragraphs: [
      '以前遇到卡点喜欢硬耗到凌晨，后来发现精力见底时写出来的判断，第二天大多要推翻重写。',
      '把问题记在卡片上，出门吹吹风或者洗一卷胶片，让潜意识继续在后台跑着，往往比死盯着屏幕更快找到出口。',
    ],
  },
  {
    id: 'essay-depth',
    num: '04',
    date: '2026-05',
    topic: '秩序',
    title: '亲手写过一遍，才算真正拥有那个概念',
    lead: '看懂一篇博客只需要十分钟，但真正把边界条件、异常分支和内存释放写进测试并跑绿，才能在脑子里落成自己的砖。',
    paragraphs: [
      '这也是为什么后来还是愿意用 C 重新写一遍基础数据结构——不是为了重复造轮子，而是确认自己真的知道轮子怎么转。',
    ],
  },
]

export type ThoughtFragment = {
  id: string
  quote: string
  context?: string
  date?: string
}

export const THOUGHTS_FRAGMENTS: ThoughtFragment[] = [
  {
    id: 'frag-1',
    quote: '真正好用的工具，是做完事之后让你几乎忘了它的存在。',
    context: '写完热键翻译面板后记下',
    date: '2026-11',
  },
  {
    id: 'frag-2',
    quote: '把复杂留给底层处理，把平静留给面前的屏幕。',
    context: '重构动画帧率之后',
    date: '2026-10',
  },
  {
    id: 'frag-3',
    quote: '慢下来不是偷懒，是为了看清哪一步根本不用走。',
    context: '夜行散步',
    date: '2026-09',
  },
  {
    id: 'frag-4',
    quote: '直觉很多时候只是被压缩过的经验，值得再拆开验证一遍。',
    context: '调试并发竞态',
    date: '2026-08',
  },
  {
    id: 'frag-5',
    quote: '一件事只要开始长期记录，时间自己会替你显影。',
    context: '整理旧笔记',
    date: '2026-07',
  },
  {
    id: 'frag-6',
    quote: '留白不是空的，它是让主要的那句话有地方呼吸。',
    context: '版式调整',
    date: '2026-06',
  },
]
