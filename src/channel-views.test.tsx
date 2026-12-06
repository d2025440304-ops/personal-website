import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import LifeView from './components/LifeView'
import StudyView from './components/StudyView'
import ThoughtsView from './components/ThoughtsView'
import {
  LIFE_HERO,
  LIFE_MOMENTS,
  LIFE_RHYTHM,
} from './data/life'
import { STUDY_HERO, STUDY_NOTES, STUDY_TRACKS } from './data/study'
import {
  THOUGHTS_ESSAYS,
  THOUGHTS_FRAGMENTS,
  THOUGHTS_HERO,
} from './data/thoughts'

/**
 * 三个频道视图的内容测试：视图是数据驱动的，
 * 断言「渲染的条目与数据一致」和「筛选 / 展开的状态机」，
 * 数据合法性本身在 data.test.ts。
 */

afterEach(cleanup)

/** 频道首屏（ChannelHero）的标题行与两个入口 */
function expectHero(lines: string[], lede: string, primaryLabel: string, secondaryLabel: string) {
  for (const line of lines) {
    expect(screen.getByText(line)).toBeInTheDocument()
  }
  expect(screen.getByText(lede)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: primaryLabel })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: secondaryLabel })).toBeInTheDocument()
}

describe('LifeView：胶片切片', () => {
  it('首屏按 LIFE_HERO 渲染', () => {
    render(<LifeView />)
    expectHero(LIFE_HERO.lines, LIFE_HERO.lede, LIFE_HERO.primaryLabel, LIFE_HERO.secondaryLabel)
  })

  it('渲染全部切片，含地点、类别与帧号', () => {
    render(<LifeView />)
    const cards = document.querySelectorAll('.moment')
    expect(cards).toHaveLength(LIFE_MOMENTS.length)
    for (const m of LIFE_MOMENTS) {
      expect(screen.getByText(m.title)).toBeInTheDocument()
      expect(screen.getByText(m.location ?? '')).toBeInTheDocument()
      expect(screen.getByText(`FRAME ${m.frameNo}`)).toBeInTheDocument()
    }
  })

  it('按类别筛选：只留该类别的切片', () => {
    render(<LifeView />)
    const city = LIFE_MOMENTS.filter((m) => m.category === '城市')
    expect(city.length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: '城市' }))
    expect(document.querySelectorAll('.moment')).toHaveLength(city.length)
    expect(screen.getByRole('button', { name: '城市' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '全部' })).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(screen.getByRole('button', { name: '全部' }))
    expect(document.querySelectorAll('.moment')).toHaveLength(LIFE_MOMENTS.length)
  })

  it('没配照片的切片收成底片片头，不留空的 16:9 相框', () => {
    render(<LifeView />)
    const withoutImage = LIFE_MOMENTS.filter((m) => !m.image).length
    expect(document.querySelectorAll('.moment__frame--film')).toHaveLength(withoutImage)
  })

  it('点切片放大：完整随记与拍摄参数，Esc 关闭', () => {
    render(<LifeView />)
    const first = LIFE_MOMENTS[0]
    fireEvent.click(screen.getByText(first.title))

    const modal = screen.getByRole('dialog', { name: first.title })
    expect(modal).toBeInTheDocument()
    // 没配照片时弹窗不再画空底片，exif 只在元信息里出现一次；excerpt 在卡片与弹窗各一份——都在弹窗内断言
    const inModal = within(modal)
    expect(inModal.getByText(`${first.location} · ${first.date}`)).toBeInTheDocument()
    expect(inModal.getByText(first.exif ?? '')).toBeInTheDocument()
    expect(inModal.getByText(first.excerpt)).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('点关闭按钮关闭放大层', () => {
    render(<LifeView />)
    fireEvent.click(screen.getByText(LIFE_MOMENTS[0].title))
    fireEvent.click(screen.getByRole('button', { name: '关闭' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('放大层的模态契约：锁滚动、焦点入内且 Tab 不逃逸、关闭后归还焦点', () => {
    render(<LifeView />)
    fireEvent.click(screen.getByText(LIFE_MOMENTS[0].title))

    const close = screen.getByRole('button', { name: '关闭' })
    expect(document.documentElement.style.overflow).toBe('hidden')
    expect(close).toHaveFocus()

    // 单控件模态：Tab 被拦截，焦点留在模态里
    fireEvent.keyDown(window, { key: 'Tab' })
    expect(close).toHaveFocus()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.documentElement.style.overflow).toBe('')
    // 焦点归还原切片卡片
    expect(document.querySelector('button.moment')).toHaveFocus()
  })

  it('放大层是模态：锁滚动、焦点交给关闭按钮、关闭后归还给触发它的切片', () => {
    render(<LifeView />)
    const trigger = screen.getByText(LIFE_MOMENTS[0].title).closest('button')
    expect(trigger).not.toBeNull()
    fireEvent.click(trigger!)

    // 打开期间底层页面不能滚
    expect(document.documentElement.style.overflow).toBe('hidden')
    const close = screen.getByRole('button', { name: '关闭' })
    expect(document.activeElement).toBe(close)

    fireEvent.click(close)
    expect(document.documentElement.style.overflow).toBe('')
    // 焦点回到原来那张切片，Tab 顺序不断链
    expect(document.activeElement).toBe(trigger)
  })

  it('日常坐标：三组标签全部渲染', () => {
    render(<LifeView />)
    for (const group of LIFE_RHYTHM) {
      expect(screen.getByText(group.label)).toBeInTheDocument()
      for (const tag of group.tags) expect(screen.getByText(tag)).toBeInTheDocument()
    }
  })
})

describe('StudyView：主线与笔记', () => {
  it('首屏按 STUDY_HERO 渲染', () => {
    render(<StudyView />)
    expectHero(STUDY_HERO.lines, STUDY_HERO.lede, STUDY_HERO.primaryLabel, STUDY_HERO.secondaryLabel)
  })

  it('主线卡片：标题、状态与关键词', () => {
    render(<StudyView />)
    expect(document.querySelectorAll('.track')).toHaveLength(STUDY_TRACKS.length)
    for (const track of STUDY_TRACKS) {
      expect(screen.getByText(track.title)).toBeInTheDocument()
      for (const t of track.topics) expect(screen.getByText(t)).toBeInTheDocument()
    }
  })

  it('笔记列表：默认展开第一条，点击互斥展开', () => {
    render(<StudyView />)
    const first = STUDY_NOTES[0]
    const second = STUDY_NOTES[1]
    const firstPanel = document.getElementById(`note-panel-${first.id}`)

    // 默认第一条展开，要点可见，面板没有 hidden
    expect(screen.getByText(first.takeaways[0])).toBeVisible()
    expect(firstPanel).not.toHaveAttribute('hidden')

    // 点第二条：第一条收起、第二条展开；收起只挂 hidden，正文仍留在 DOM 里
    fireEvent.click(screen.getByText(second.title))
    expect(screen.getByText(first.takeaways[0])).not.toBeVisible()
    expect(firstPanel).toHaveAttribute('hidden', 'until-found')
    expect(screen.getByText(second.takeaways[0])).toBeVisible()

    // 再点已展开的第二条：收起
    fireEvent.click(screen.getByText(second.title))
    expect(screen.getByText(second.takeaways[0])).not.toBeVisible()
    expect(document.getElementById(`note-panel-${second.id}`)).toHaveAttribute(
      'hidden',
      'until-found',
    )
  })

  it('笔记是 APG 手风琴：h3 包住触发器，aria-expanded / aria-controls 指向正文面板', () => {
    render(<StudyView />)
    const first = STUDY_NOTES[0]
    const trigger = screen.getByRole('button', { name: new RegExp(first.title) })

    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.closest('h3')).not.toBeNull()
    // 触发器内不能再套块级内容（h3 / div / p），只留 span 这类 phrasing content
    expect(trigger.querySelector('h3, div, p, ul, li')).toBeNull()
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    const panelId = trigger.getAttribute('aria-controls')
    expect(panelId).toBe(`note-panel-${first.id}`)
    expect(document.getElementById(panelId!)).toHaveClass('note__body')

    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('筛选书单：只剩 kind=书单 的卡片', () => {
    render(<StudyView />)
    const books = STUDY_NOTES.filter((n) => n.kind === '书单')
    expect(books.length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: '书单' }))
    expect(document.querySelectorAll('.note')).toHaveLength(books.length)
    fireEvent.click(screen.getByRole('button', { name: '笔记' }))
    expect(document.querySelectorAll('.note')).toHaveLength(STUDY_NOTES.length - books.length)
  })
})

describe('ThoughtsView：札记与句摘', () => {
  it('首屏按 THOUGHTS_HERO 渲染', () => {
    render(<ThoughtsView />)
    expectHero(THOUGHTS_HERO.lines, THOUGHTS_HERO.lede, THOUGHTS_HERO.primaryLabel, THOUGHTS_HERO.secondaryLabel)
  })

  it('札记默认展开第一篇，展开/收起互斥', () => {
    render(<ThoughtsView />)
    const first = THOUGHTS_ESSAYS[0]
    const second = THOUGHTS_ESSAYS[1]

    expect(screen.getByText(first.paragraphs[0])).toBeVisible()
    fireEvent.click(screen.getByText(second.title))
    // 收起只是挂 hidden，正文留在 DOM 里（页内查找仍能命中）
    expect(screen.getByText(first.paragraphs[0])).not.toBeVisible()
    expect(document.getElementById(`essay-panel-${first.id}`)).toHaveAttribute(
      'hidden',
      'until-found',
    )
    expect(screen.getByText(second.paragraphs[0])).toBeVisible()
    fireEvent.click(screen.getByText(second.title))
    expect(screen.getByText(second.paragraphs[0])).not.toBeVisible()
  })

  it('札记是 APG 手风琴：h3 包住触发器，aria-expanded / aria-controls 指向全文面板', () => {
    render(<ThoughtsView />)
    const first = THOUGHTS_ESSAYS[0]
    const trigger = screen.getByRole('button', { name: new RegExp(first.title) })

    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.closest('h3')).not.toBeNull()
    expect(trigger.querySelector('h3, div, p, ul, li')).toBeNull()
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger.getAttribute('aria-controls')).toBe(`essay-panel-${first.id}`)
    expect(document.getElementById(`essay-panel-${first.id}`)).toHaveClass('essay__full')

    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('按主题筛选札记', () => {
    render(<ThoughtsView />)
    const order = THOUGHTS_ESSAYS.filter((e) => e.topic === '秩序')
    expect(order.length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: '秩序' }))
    expect(document.querySelectorAll('.essay')).toHaveLength(order.length)
    // 默认展开的第一篇就在「秩序」里，筛选后全文仍可见
    expect(screen.getByText(order[0].paragraphs[0])).toBeVisible()
    // 点开筛选后未展开的那篇
    const other = order.find((e) => e.id !== THOUGHTS_ESSAYS[0].id)
    if (other) {
      fireEvent.click(screen.getByText(other.title))
      expect(screen.getByText(other.paragraphs[0])).toBeVisible()
    }
  })

  it('句摘：全部渲染，短句带引号，附日期与语境', () => {
    render(<ThoughtsView />)
    const quotes = document.querySelectorAll('.fragment')
    expect(quotes).toHaveLength(THOUGHTS_FRAGMENTS.length)
    for (const frag of THOUGHTS_FRAGMENTS) {
      expect(screen.getByText(`「${frag.quote}」`)).toBeInTheDocument()
      expect(screen.getByText(`${frag.date} · ${frag.context}`)).toBeInTheDocument()
    }
  })
})
