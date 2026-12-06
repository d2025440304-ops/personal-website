import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { TECH_ABOUT, TECH_HERO, SITE_SETTINGS } from '../data/tech'
import AdminApp from './AdminApp'

function jsonResponse(status: number, payload: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  } as Response
}

const mediaAsset = {
  id: 'med_test',
  objectKey: 'images/' + 'a'.repeat(64) + '.webp',
  publicUrl: 'http://api.test/media/images/' + 'a'.repeat(64) + '.webp',
  mimeType: 'image/webp',
  width: 512,
  height: 384,
  sizeBytes: 2048,
  sha256: 'a'.repeat(64),
  createdAt: '2026-12-01T00:00:00Z',
}

const baseItems = [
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
  {
    id: 'life-hero',
    channel: 'life',
    type: 'hero',
    slug: 'hero',
    status: 'published',
    sortOrder: 0,
    data: { lines: ['鸽群飞过黑夜，', '城市安静得像一张底片。'], lede: '生活导语', primaryLabel: '看切片', secondaryLabel: '日常坐标' },
    version: 1,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'life-life_moment-moment-1',
    channel: 'life',
    type: 'life_moment',
    slug: 'moment-1',
    status: 'published',
    sortOrder: 1,
    data: { id: 'moment-1', category: '日常', location: '成都', title: '老街咖啡馆', excerpt: '雨点打在玻璃上' },
    version: 1,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'study-study_note-note-1',
    channel: 'study',
    type: 'study_note',
    slug: 'note-1',
    status: 'published',
    sortOrder: 1,
    data: { id: 'note-1', kind: '笔记', date: '2026-12', title: '测试笔记', topic: '系统', summary: '公开摘要', takeaways: ['要点'] },
    version: 1,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
]

function mockAdminFetch(
  items = baseItems,
  mediaItems = [mediaAsset],
  mediaListStatus = 200,
  options: { loginStatus?: number; withRevision?: boolean } = {},
) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.endsWith('/api/v1/admin/session')) {
      return jsonResponse(200, { authenticated: false })
    }
    if (url.endsWith('/api/v1/admin/login')) {
      if (options.loginStatus && options.loginStatus >= 400) {
        return jsonResponse(options.loginStatus, { error: { code: 'unauthorized', message: '账号或密码错误' } })
      }
      return jsonResponse(200, {
        authenticated: true,
        user: { id: 'admin-1', username: 'admin' },
        csrfToken: 'csrf-token',
      })
    }
    if (url.endsWith('/api/v1/admin/logout')) {
      return jsonResponse(200, { ok: true })
    }
    if ((url.endsWith('/api/v1/admin/content') || url.includes('/api/v1/admin/content?')) && init?.method === 'POST') {
      const body = JSON.parse(String(init.body))
      return jsonResponse(201, {
        item: {
          id: `${body.channel}-${body.type}-${body.slug}`,
          channel: body.channel,
          type: body.type,
          slug: body.slug,
          status: 'draft',
          sortOrder: body.sortOrder,
          data: body.data,
          version: 1,
          createdAt: '2026-12-06T00:00:00Z',
          updatedAt: '2026-12-06T00:00:00Z',
        },
      })
    }
    if (url.endsWith('/api/v1/admin/content') || url.includes('/api/v1/admin/content?')) {
      return jsonResponse(200, { items })
    }
    if (url.includes('/publish')) {
      const matched = items.find((item) => url.includes(encodeURIComponent(item.id))) ?? items[0]
      return jsonResponse(200, { item: { ...matched, status: 'published', version: matched.version + 1, draftData: undefined } })
    }
    if (url.includes('/unpublish')) {
      const matched = items.find((item) => url.includes(encodeURIComponent(item.id))) ?? items[0]
      return jsonResponse(200, { item: { ...matched, status: 'draft', publishedAt: undefined } })
    }
    if (url.includes('/restore/')) {
      const matched = items.find((item) => url.includes(encodeURIComponent(item.id))) ?? items[0]
      return jsonResponse(200, { item: { ...matched, draftData: matched.data, draftUpdatedAt: '2026-12-06T02:00:00Z' } })
    }
    const matchedItem = items.find((item) => url.endsWith(`/api/v1/admin/content/${encodeURIComponent(item.id)}`))
    if (matchedItem && init?.method === 'PATCH') {
      const body = JSON.parse(String(init.body))
      return jsonResponse(200, {
        item: {
          ...matchedItem,
          draftSlug: body.slug,
          draftSortOrder: body.sortOrder,
          draftData: body.data,
          draftUpdatedAt: '2026-12-06T01:00:00Z',
        },
      })
    }
    if (matchedItem && init?.method === 'DELETE') {
      return jsonResponse(200, { ok: true })
    }
    if (url.includes('/revisions')) {
      return jsonResponse(200, {
        items: options.withRevision
          ? [
              {
                id: 'rev-1',
                contentItemId: items[0].id,
                version: 1,
                slug: items[0].slug,
                sortOrder: items[0].sortOrder,
                data: items[0].data,
                createdAt: '2026-12-05T10:00:00Z',
              },
            ]
          : [],
      })
    }
    if (url.includes('/api/v1/admin/media')) {
      if (init?.method === 'POST') {
        return jsonResponse(201, { item: { ...mediaAsset, id: 'med_uploaded' } })
      }
      if (init?.method === 'DELETE') {
        return jsonResponse(200, { ok: true })
      }
      if (mediaListStatus !== 200) {
        return jsonResponse(mediaListStatus, { error: { code: 'internal_error', message: '媒体数据库不可用' } })
      }
      return jsonResponse(200, { items: mediaItems })
    }
    throw new Error(`unexpected fetch ${url}`)
  })
}

async function loginToAdmin() {
  fireEvent.change(await screen.findByLabelText('用户名'), { target: { value: 'admin' } })
  fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'local-password' } })
  fireEvent.click(screen.getByRole('button', { name: '登录' }))
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('AdminApp（直接画布工作台）', () => {
  it('未配置 API 时给出明确配置提示', () => {
    vi.stubEnv('VITE_API_BASE_URL', '')
    render(<AdminApp />)
    expect(screen.getByText('尚未配置内容 API')).toBeInTheDocument()
  })

  it('登录后直接呈现可编辑站点画布，支持点击文案原地改写与保存草稿 / 一键发布', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const fetchMock = mockAdminFetch()
    vi.stubGlobal('fetch', fetchMock)

    render(<AdminApp />)
    await loginToAdmin()

    await screen.findByText('所见即所得 · 直接画布')
    expect(screen.getByText('楼顶的天空很宽，')).toBeInTheDocument()

    // 直接在画布上点击首屏导语并修改
    fireEvent.click(screen.getByRole('button', { name: '点击编辑首屏导语' }))
    const editor = screen.getByLabelText('编辑首屏导语')
    fireEvent.change(editor, { target: { value: '灵感一来，直接在画面上改写！' } })
    fireEvent.blur(editor)

    expect(screen.getByText('1 处未保存改动')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '保存草稿' }))
    expect(await screen.findByText(/已保存 1 项草稿/)).toBeInTheDocument()

    // 再次点击一键发布
    fireEvent.click(screen.getByRole('button', { name: '一键发布' }))
    expect(await screen.findByText(/已发布 .* 项修改，公开页面立即生效/)).toBeInTheDocument()
  })

  it('支持直接点击背景图拖拽/选择上传图片，并可切换频道和手机 390px 画布', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const fetchMock = mockAdminFetch()
    vi.stubGlobal('fetch', fetchMock)

    const { container } = render(<AdminApp />)
    await loginToAdmin()
    await screen.findByText('所见即所得 · 直接画布')

    const bgZone = screen.getByRole('button', { name: '点击或拖拽上传首屏背景图' })
    const file = new File(['fake-png'], 'sky.png', { type: 'image/png' })
    fireEvent.drop(bgZone, { dataTransfer: { files: [file] } })

    expect(await screen.findByText(/已上传并换上新图/)).toBeInTheDocument()
    expect(container.querySelector('.hero__slice img')).toHaveAttribute('src', mediaAsset.publicUrl)

    // 切换频道到生活与门扉，以及 390px 手机宽度
    const chGroup = screen.getByRole('group', { name: '切换编辑频道' })
    fireEvent.click(within(chGroup).getByRole('button', { name: '生活' }))
    expect(await screen.findByText('老街咖啡馆')).toBeInTheDocument()

    // 就地新增一条切片
    fireEvent.click(screen.getByRole('button', { name: '+ 记一条切片' }))
    expect(await screen.findByText(/已就地新增一条占位卡片/)).toBeInTheDocument()

    // 切换窄屏 390px
    fireEvent.click(screen.getByRole('button', { name: '手机 390px' }))
    expect(container.querySelector('.studio-canvas--mobile')).toBeInTheDocument()

    // 切换到学习、感悟与门扉画布
    fireEvent.click(within(chGroup).getByRole('button', { name: '学习' }))
    expect(await screen.findByText('测试笔记')).toBeInTheDocument()
    fireEvent.click(within(chGroup).getByRole('button', { name: '感悟' }))
    expect(await screen.findByText(/散场之后/)).toBeInTheDocument()
    fireEvent.click(within(chGroup).getByRole('button', { name: '门扉' }))
    expect(await screen.findByRole('heading', { level: 1, name: '选一扇门，走进不同的角落' })).toBeInTheDocument()
  })

  it('支持滑出右侧详细抽屉管理目录、表单校验、媒体库与列表失败报错', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const fetchMock = mockAdminFetch(baseItems, [mediaAsset], 500)
    vi.stubGlobal('fetch', fetchMock)

    render(<AdminApp />)
    await loginToAdmin()
    await screen.findByText('所见即所得 · 直接画布')

    // 打开详情面板并触发本地必填校验拦截
    fireEvent.click(screen.getByRole('button', { name: /目录（/ }))
    const dialog = await screen.findByRole('dialog', { name: '条目属性、目录与媒体库' })
    expect(dialog).toBeInTheDocument()

    // 切换到「测试笔记」并清空标题触发保存本条本地校验
    const listNav = within(dialog).getByRole('navigation', { name: '内容列表' })
    fireEvent.click(within(listNav).getByRole('button', { name: /测试笔记/ }))
    fireEvent.change(within(dialog).getByLabelText('标题'), { target: { value: '  ' } })
    fireEvent.click(within(dialog).getByRole('button', { name: '保存本条' }))
    expect(await screen.findByText('「标题」不能为空')).toBeInTheDocument()

    // 切到媒体库 tab 看到明确失败提示（不伪装成空库）
    fireEvent.click(within(dialog).getByRole('button', { name: /媒体库/ }))
    expect(await screen.findByText(/媒体库加载失败：媒体数据库不可用/)).toBeInTheDocument()

    // Esc 关闭抽屉
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('支持详情入口发布/下架/删除/恢复历史、目录筛选新建、媒体库绑定/复制/删除与退出登录', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    vi.stubGlobal('confirm', vi.fn(() => true))
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    const draftNote = {
      ...baseItems[5],
      id: 'study-study_note-draft-2',
      slug: 'draft-2',
      status: 'draft' as const,
      data: { id: 'draft-2', kind: '笔记', date: '2026-12', title: '可删草稿', topic: '系统', summary: '待删摘要', takeaways: ['一'] },
    }
    const fetchMock = mockAdminFetch([...baseItems, draftNote], [mediaAsset], 200, { withRevision: true })
    vi.stubGlobal('fetch', fetchMock)

    render(<AdminApp />)
    await loginToAdmin()
    await screen.findByText('所见即所得 · 直接画布')

    // 点击画布上的「首屏更多设置」直接定位并滑出抽屉
    fireEvent.click(screen.getByRole('button', { name: '首屏更多设置' }))
    const dialog = await screen.findByRole('dialog', { name: '条目属性、目录与媒体库' })

    // 调整 slug / sortOrder，发布本条、恢复版本
    fireEvent.change(within(dialog).getByLabelText('页面标识（slug）'), { target: { value: 'hero' } })
    fireEvent.change(within(dialog).getByLabelText('排序'), { target: { value: '0' } })
    fireEvent.click(within(dialog).getByRole('button', { name: '发布本条' }))
    expect(await screen.findByText(/已发布为版本/)).toBeInTheDocument()

    // 恢复历史版本
    const restoreBtn = await within(dialog).findByRole('button', { name: '恢复为草稿' })
    fireEvent.click(restoreBtn)
    expect(await screen.findByText(/版本 .* 已恢复为草稿/)).toBeInTheDocument()

    // 切换到媒体库上传、绑定为背景图、复制 URL 并删除
    const tablist = within(dialog).getByRole('tablist')
    fireEvent.click(within(tablist).getByRole('button', { name: /媒体库/ }))
    const bindBtn = await within(dialog).findByRole('button', { name: '设为背景图' })
    fireEvent.click(bindBtn)
    expect(await screen.findByText(/已更换图片，画布已同步更新/)).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: '复制 URL' }))
    expect(writeText).toHaveBeenCalledWith(mediaAsset.publicUrl)

    const uploadInput = within(dialog).getByLabelText('上传图片')
    fireEvent.change(uploadInput, { target: { files: [new File(['img'], 'new.webp', { type: 'image/webp' })] } })
    expect(await screen.findByText(/已上传/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '关闭提示' }))

    const mediaSection = within(dialog).getByRole('region', { name: '图片媒体库' })
    fireEvent.dragOver(mediaSection)
    fireEvent.dragLeave(mediaSection)
    fireEvent.drop(mediaSection, { dataTransfer: { files: [new File(['img2'], 'drop.png', { type: 'image/png' })] } })
    expect(await screen.findByText(/已上传/)).toBeInTheDocument()

    fireEvent.click(within(dialog).getAllByRole('button', { name: '删除' })[0])
    expect(await screen.findByText(/图片已删除/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '关闭提示' }))

    // 切换到全部目录筛选 + 新建条目 + 选中已发布条目下架后删除
    fireEvent.click(within(tablist).getByRole('button', { name: /全部目录/ }))
    fireEvent.click(within(dialog).getByRole('button', { name: '新建' }))
    fireEvent.change(within(dialog).getByLabelText('slug'), { target: { value: 'quick-note' } })
    fireEvent.click(within(dialog).getByRole('button', { name: '创建草稿' }))
    expect(await screen.findByText(/已新建内容/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '关闭提示' }))

    fireEvent.click(within(tablist).getByRole('button', { name: /全部目录/ }))
    const listNav = within(dialog).getByRole('navigation', { name: '内容列表' })
    fireEvent.click(within(listNav).getByRole('button', { name: /可删草稿/ }))
    fireEvent.click(within(dialog).getByRole('button', { name: '删除' }))
    expect(await screen.findByText(/内容已删除/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()

    // 重新打开目录选择已发布的「测试笔记」并下架
    fireEvent.click(screen.getByRole('button', { name: /目录（/ }))
    const freshDialog = await screen.findByRole('dialog', { name: '条目属性、目录与媒体库' })
    fireEvent.click(within(within(freshDialog).getByRole('navigation', { name: '内容列表' })).getByRole('button', { name: /测试笔记/ }))
    fireEvent.click(within(freshDialog).getByRole('button', { name: '下架' }))
    expect(await screen.findByText(/已下架/)).toBeInTheDocument()

    // 关闭抽屉并退出登录
    fireEvent.click(within(freshDialog).getByRole('button', { name: '关闭' }))
    fireEvent.click(screen.getByRole('button', { name: '退出' }))
    expect(await screen.findByRole('button', { name: '登录' })).toBeInTheDocument()
  })

  it('登录失败时显示错误提示，拖拽非图片到背景图给出拦截提示，支持恢复默认背景图', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test')
    const heroWithBg = {
      ...baseItems[0],
      data: { ...TECH_HERO, bgImage: mediaAsset.publicUrl },
    }
    const failLoginFetch = mockAdminFetch([heroWithBg, ...baseItems.slice(1)], [mediaAsset], 200, { loginStatus: 401 })
    vi.stubGlobal('fetch', failLoginFetch)

    render(<AdminApp />)
    await loginToAdmin()
    expect(await screen.findByText(/账号或密码错误/)).toBeInTheDocument()

    // 换回正常 fetch 登录后测试恢复默认图 & 拦截非图片文件
    vi.stubGlobal('fetch', mockAdminFetch([heroWithBg, ...baseItems.slice(1)]))
    fireEvent.click(screen.getByRole('button', { name: '登录' }))
    await screen.findByText('所见即所得 · 直接画布')

    const bgZone = screen.getByRole('button', { name: '点击或拖拽上传首屏背景图' })
    fireEvent.drop(bgZone, { dataTransfer: { files: [new File(['txt'], 'bad.txt', { type: 'text/plain' })] } })
    expect(await screen.findByText('仅支持 JPG、PNG 或静态 WebP 图片')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '恢复默认' }))
    expect(await screen.findByText(/已清除自定义图片/)).toBeInTheDocument()
  })
})
