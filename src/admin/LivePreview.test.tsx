import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import LivePreview from './LivePreview'
import type { AdminContentItem } from '../api/admin'
import { SITE_SETTINGS, TECH_ABOUT, TECH_HERO } from '../data/tech'

const items: AdminContentItem[] = [
  {
    id: 'tech-hero',
    channel: 'tech',
    type: 'hero',
    slug: 'hero',
    status: 'published',
    sortOrder: 0,
    data: TECH_HERO,
    version: 1,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'tech-about',
    channel: 'tech',
    type: 'tech_about',
    slug: 'about',
    status: 'published',
    sortOrder: 1,
    data: TECH_ABOUT,
    version: 1,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'tech-settings',
    channel: 'tech',
    type: 'site_settings',
    slug: 'settings',
    status: 'published',
    sortOrder: 1,
    data: SITE_SETTINGS,
    version: 1,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
]

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('LivePreview', () => {
  it('支持切换四频道与门扉实时预览、切换窄屏视口、锚点定位与拦截跳转', async () => {
    const scrollToSpy = vi.fn()
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value: scrollToSpy,
    })

    const { container } = render(
      <LivePreview
        items={items}
        selected={items[0]}
        draftData={{ ...TECH_HERO, lede: '预览中的自定义导语' }}
        draftSortOrder="0"
      />,
    )

    expect(screen.getByText('预览中的自定义导语')).toBeInTheDocument()

    // 切换窄屏与桌面视口
    fireEvent.click(screen.getByRole('button', { name: '窄屏' }))
    expect(container.querySelector('.admin-preview__viewport--mobile')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '桌面' }))
    expect(container.querySelector('.admin-preview__viewport--mobile')).toBeNull()

    // 定位当前区
    fireEvent.click(screen.getByRole('button', { name: '定位当前区' }))
    expect(scrollToSpy).toHaveBeenCalled()

    // 拦截预览内锚点点击而不是页面跳走
    const projectLink = container.querySelector('.admin-preview__canvas a[href="#projects"]')
    if (projectLink) fireEvent.click(projectLink)

    // 切换到门扉、生活、学习、感悟
    const switcher = screen.getByRole('group', { name: '切换预览频道' })
    fireEvent.click(within(switcher).getByRole('button', { name: '门扉' }))
    expect(await screen.findByText('选一扇门，走进不同的角落')).toBeInTheDocument()

    fireEvent.click(within(switcher).getByRole('button', { name: '生活' }))
    expect(await screen.findByText(/鸽群飞过黑夜/)).toBeInTheDocument()

    fireEvent.click(within(switcher).getByRole('button', { name: '学习' }))
    expect(await screen.findByText(/把名词连成网/)).toBeInTheDocument()

    fireEvent.click(within(switcher).getByRole('button', { name: '感悟' }))
    expect(await screen.findByText(/散场之后/)).toBeInTheDocument()
  })
})
