import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import LifeView from './components/LifeView'
import StudyView from './components/StudyView'
import ThoughtsView from './components/ThoughtsView'
import Hero from './components/Hero'
import About from './components/About'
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
      expect(screen.getByText(m.location)).toBeInTheDocument()
      expect(screen.getByText(`FRAME ${m.frameNo}`)).toBeInTheDocument()
    }
  })

  it('显示三张真实照片，现场小图在卡片和放大层都保持小图样式', () => {
    render(<LifeView />)
    const photoMoments = LIFE_MOMENTS.filter((moment) => moment.image)
    const cardImages = [...document.querySelectorAll<HTMLImageElement>('.moment__img')]
    expect(cardImages.map((image) => image.src)).toEqual(photoMoments.map((moment) => new URL(moment.image!, window.location.href).href))
    expect(document.querySelector('.moment__img--small')).toBeInTheDocument()

    const liveMoment = LIFE_MOMENTS.find((moment) => moment.id === 'live-crowd')!
    fireEvent.click(screen.getByRole('button', { name: new RegExp(liveMoment.title) }))
    const modal = screen.getByRole('dialog', { name: liveMoment.title })
    expect(within(modal).getByRole('img', { name: liveMoment.title })).toHaveClass('moment-modal__img--small')
  })

  it('模态层锁滚动、将焦点放到关闭按钮，并在关闭后还原焦点和滚动状态', () => {
    document.documentElement.style.overflow = 'auto'
    render(<LifeView />)
    const opener = screen.getByRole('button', { name: new RegExp(LIFE_MOMENTS[0].title) })
    opener.focus()
    fireEvent.click(opener)

    const close = screen.getByRole('button', { name: '关闭' })
    expect(document.documentElement.style.overflow).toBe('hidden')
    expect(close).toHaveFocus()
    fireEvent.keyDown(close, { key: 'Tab' })
    expect(close).toHaveFocus()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.documentElement.style.overflow).toBe('auto')
    expect(opener).toHaveFocus()
    document.documentElement.style.overflow = ''
  })

  it('点模态层背景关闭，点内容区不会关闭', () => {
    render(<LifeView />)
    const title = LIFE_MOMENTS[0].title
    fireEvent.click(screen.getByRole('button', { name: new RegExp(title) }))
    const modal = screen.getByRole('dialog', { name: title })
    fireEvent.click(within(modal).getByRole('img', { name: title }))
    expect(screen.getByRole('dialog', { name: title })).toBeInTheDocument()
    fireEvent.click(modal)
    expect(screen.queryByRole('dialog')).toBeNull()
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

  it('点切片放大：完整随记与拍摄参数，Esc 关闭', () => {
    render(<LifeView />)
    const first = LIFE_MOMENTS[0]
    fireEvent.click(screen.getByText(first.title))

    const modal = screen.getByRole('dialog', { name: first.title })
    expect(modal).toBeInTheDocument()
    // exif 同时在弹窗的底片构图与元信息里出现两次，excerpt 在卡片与弹窗各一份——都在弹窗内断言
    const inModal = within(modal)
    expect(inModal.getByText(`${first.location} · ${first.date}`)).toBeInTheDocument()
    expect(inModal.getAllByText(first.exif).length).toBeGreaterThanOrEqual(2)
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

  it('日常坐标：三组标签全部渲染', () => {
    render(<LifeView />)
    for (const group of LIFE_RHYTHM) {
      expect(screen.getByText(group.label)).toBeInTheDocument()
      for (const tag of group.tags) expect(screen.getByText(tag)).toBeInTheDocument()
    }
  })
})

describe('全幅图像和作者头像', () => {
  it('Hero 使用五条图像切片组成全幅画面', () => {
    render(<Hero />)
    expect(document.querySelectorAll('.hero .tiled-image__tile')).toHaveLength(5)
  })

  it('About 渲染作者头像', () => {
    render(<About />)
    expect(screen.getByRole('img', { name: 'Dai 的头像' })).toHaveAttribute('src', expect.stringContaining('avatar.webp'))
  })
})

describe('StudyView：主线与笔记', () => {
  it('首屏按 STUDY_HERO 渲染', () => {
    render(<StudyView />)
    expectHero(STUDY_HERO.lines, STUDY_HERO.lede, STUDY_HERO.primaryLabel, STUDY_HERO.secondaryLabel)
  })

  it('主线卡片：标题、推进度与关键词', () => {
    render(<StudyView />)
    expect(document.querySelectorAll('.track')).toHaveLength(STUDY_TRACKS.length)
    for (const track of STUDY_TRACKS) {
      expect(screen.getByText(track.title)).toBeInTheDocument()
      expect(screen.getByLabelText(`当前推进度 ${track.progress}%`)).toBeInTheDocument()
      for (const t of track.topics) expect(screen.getByText(t)).toBeInTheDocument()
    }
  })

  it('笔记列表：默认展开第一条，点击互斥展开', () => {
    render(<StudyView />)
    const first = STUDY_NOTES[0]
    const second = STUDY_NOTES[1]

    // 默认第一条展开，要点可见
    expect(screen.getByText(first.takeaways[0])).toBeVisible()

    // 点第二条：第一条收起、第二条展开
    fireEvent.click(screen.getByText(second.title))
    expect(screen.queryByText(first.takeaways[0])).toBeNull()
    expect(screen.getByText(second.takeaways[0])).toBeVisible()

    // 再点已展开的第二条：收起
    fireEvent.click(screen.getByText(second.title))
    expect(screen.queryByText(second.takeaways[0])).toBeNull()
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
    expect(screen.queryByText(first.paragraphs[0])).toBeNull()
    expect(screen.getByText(second.paragraphs[0])).toBeVisible()
    fireEvent.click(screen.getByText(second.title))
    expect(screen.queryByText(second.paragraphs[0])).toBeNull()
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
