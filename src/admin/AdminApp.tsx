import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react'
import {
  AdminApiError,
  createAdminContent,
  deleteAdminContent,
  deleteAdminMedia,
  fetchAdminSession,
  listAdminContent,
  listAdminMedia,
  listAdminRevisions,
  loginAdmin,
  logoutAdmin,
  publishAdminContent,
  restoreAdminRevision,
  saveAdminDraft,
  unpublishAdminContent,
  uploadAdminMedia,
  type AdminContentItem,
  type AdminMediaAsset,
  type AdminRevision,
  type AdminSession,
} from '../api/admin'
import type { ChannelId } from '../data/channels'
import Nav from '../components/Nav'
import Hero from '../components/Hero'
import Projects from '../components/Projects'
import About from '../components/About'
import Contact from '../components/Contact'
import Portal from '../components/Portal'
import { DovesBreak } from '../App'
import { SiteContentContext } from '../components/siteContentContext'
import { InlineEditContext, targetKey, type InlineEditContextValue, type InlineTarget } from '../components/inlineEditContext'
import ContentForm from './ContentForm'
import {
  cloneContentRecord,
  isContentRecord,
  isSupportedImageFile,
  prepareContentForSave,
  type ContentRecord,
} from './contentFormState'
import { CHANNEL_LABELS, CONTENT_TYPE_OPTIONS, TYPE_LABELS, typeLabel } from './contentTypes'
import { bindMediaToContent, canBindMediaToType, type HeroImageTarget } from './mediaBinding'
import { buildCanvasSiteContent, resolveInlineTarget, type DraftOverride } from './previewContent'
import './admin.css'

const LifeView = lazy(() => import('../components/LifeView'))
const StudyView = lazy(() => import('../components/StudyView'))
const ThoughtsView = lazy(() => import('../components/ThoughtsView'))

type SessionState =
  | { status: 'loading' }
  | { status: 'unauthenticated' }
  | { status: 'authenticated'; username: string; csrfToken: string }

type Feedback = {
  kind: 'ok' | 'error'
  text: string
} | null

type Surface = ChannelId | 'portal'
type DrawerTab = 'item' | 'list' | 'media'
type ChannelFilter = 'all' | ChannelId

const SURFACE_TABS: Array<{ id: Surface; label: string }> = [
  { id: 'tech', label: '技术' },
  { id: 'life', label: '生活' },
  { id: 'study', label: '学习' },
  { id: 'thoughts', label: '感悟' },
  { id: 'portal', label: '门扉' },
]

const CHANNEL_FILTERS: Array<{ id: ChannelFilter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'tech', label: '技术' },
  { id: 'life', label: '生活' },
  { id: 'study', label: '学习' },
  { id: 'thoughts', label: '感悟' },
]

function editableData(item: AdminContentItem): ContentRecord {
  return cloneContentRecord(item.draftData ?? item.data)
}

function itemTitle(item: AdminContentItem, override?: DraftOverride) {
  if (item.type === 'hero') return `${CHANNEL_LABELS[item.channel] ?? item.channel}频道首屏与背景图`
  if (item.type === 'tech_about') return '关于板块与技术栈'
  if (item.type === 'site_settings') return '全站导航、门扉与联系文案'
  const data = override?.data ?? item.draftData ?? item.data
  if (!isContentRecord(data)) return item.slug
  for (const key of ['title', 'name', 'quote', 'label', 'brandName', 'lede']) {
    const value = data[key]
    if (typeof value === 'string' && value.length > 0) return value
  }
  return item.slug
}

function formatTime(value?: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function statusLabel(status: AdminContentItem['status']) {
  if (status === 'published') return '已发布'
  if (status === 'archived') return '已下架'
  return '草稿'
}

function errorMessage(error: unknown) {
  if (error instanceof AdminApiError) return error.message
  if (error instanceof Error) return error.message
  return '操作失败'
}

function LoginPanel({ onLoggedIn }: { onLoggedIn: (session: AdminSession) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const session = await loginAdmin(username, password)
      if (!session.authenticated || !session.user || !session.csrfToken) {
        throw new Error('登录响应不完整')
      }
      onLoggedIn(session)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="admin-login">
      <form className="admin-login__card" onSubmit={submit}>
        <p className="admin-kicker">Direct Canvas Workbench</p>
        <h1>作者工作台</h1>
        <p className="admin-muted">登录后可直接在页面上点击文字改写、点击或拖拽背景图片上传，改完一键发布。</p>
        <label>
          用户名
          <input value={username} autoComplete="username" onChange={(event) => setUsername(event.target.value)} required />
        </label>
        <label>
          密码
          <input value={password} type="password" autoComplete="current-password" onChange={(event) => setPassword(event.target.value)} required />
        </label>
        {error && <p className="admin-alert admin-alert--error">{error}</p>}
        <button className="admin-button admin-button--primary" disabled={busy} type="submit">
          {busy ? '正在登录…' : '登录'}
        </button>
      </form>
    </main>
  )
}

export default function AdminApp() {
  const apiConfigured = Boolean(import.meta.env.VITE_API_BASE_URL?.trim())
  const [session, setSession] = useState<SessionState>({ status: 'loading' })
  const [bootError, setBootError] = useState('')
  const [items, setItems] = useState<AdminContentItem[]>([])
  const [draftOverrides, setDraftOverrides] = useState<Record<string, DraftOverride>>({})
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [surface, setSurface] = useState<Surface>('tech')
  const [viewportMode, setViewportMode] = useState<'desktop' | 'mobile'>('desktop')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('item')
  const [query, setQuery] = useState('')
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('all')
  const [revisions, setRevisions] = useState<AdminRevision[]>([])
  const [mediaAssets, setMediaAssets] = useState<AdminMediaAsset[]>([])
  const [mediaError, setMediaError] = useState('')
  const [mediaDragOver, setMediaDragOver] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [uploadingKey, setUploadingKey] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [createType, setCreateType] = useState(0)
  const [createSlug, setCreateSlug] = useState('')
  const [createSortOrder, setCreateSortOrder] = useState('100')
  const canvasRef = useRef<HTMLDivElement>(null)
  const revisionSeq = useRef(0)

  const loadRevisions = useCallback(async (id: string) => {
    const seq = ++revisionSeq.current
    try {
      const list = await listAdminRevisions(id)
      if (seq === revisionSeq.current) setRevisions(list)
    } catch {
      if (seq === revisionSeq.current) setRevisions([])
    }
  }, [])

  const selectItem = useCallback((item: AdminContentItem) => {
    setSelectedId(item.id)
    void loadRevisions(item.id)
  }, [loadRevisions])

  const loadItems = useCallback(async (preferredId?: string) => {
    const list = await listAdminContent()
    setItems(list)
    const target = (preferredId ? list.find((item) => item.id === preferredId) : undefined) ?? list[0]
    if (target) {
      selectItem(target)
    } else {
      setSelectedId(null)
      setRevisions([])
    }
  }, [selectItem])

  const loadMedia = useCallback(async () => {
    try {
      setMediaAssets(await listAdminMedia())
      setMediaError('')
    } catch (error) {
      setMediaError(errorMessage(error))
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchAdminSession()
      .then(async (remoteSession) => {
        if (cancelled) return
        if (!remoteSession.authenticated || !remoteSession.user || !remoteSession.csrfToken) {
          setSession({ status: 'unauthenticated' })
          return
        }
        setSession({ status: 'authenticated', username: remoteSession.user.username, csrfToken: remoteSession.csrfToken })
        try {
          await Promise.all([loadItems(), loadMedia()])
        } catch (error) {
          if (!cancelled) setBootError(errorMessage(error))
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setBootError(errorMessage(error))
          setSession({ status: 'unauthenticated' })
        }
      })
    return () => {
      cancelled = true
    }
  }, [loadItems, loadMedia])

  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  const selected = items.find((item) => item.id === selectedId) ?? null
  const activeOverride = selected ? draftOverrides[selected.id] : undefined
  const activeSlug = activeOverride?.slug ?? selected?.draftSlug ?? selected?.slug ?? ''
  const activeSortOrder = String(activeOverride?.sortOrder ?? selected?.draftSortOrder ?? selected?.sortOrder ?? 100)
  const activeData = useMemo(
    () => (activeOverride?.data ?? (selected ? editableData(selected) : {})),
    [activeOverride, selected],
  )

  const dirtyIds = useMemo(() => Object.keys(draftOverrides), [draftOverrides])
  const pendingPublishItems = useMemo(
    () => items.filter((item) => Boolean(draftOverrides[item.id]) || Boolean(item.draftData) || item.status === 'draft'),
    [items, draftOverrides],
  )

  const canvasSiteContent = useMemo(
    () => buildCanvasSiteContent(items, draftOverrides),
    [items, draftOverrides],
  )

  const filteredItems = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return items.filter((item) => {
      if (channelFilter !== 'all' && item.channel !== channelFilter) return false
      if (!needle) return true
      return `${typeLabel(item.channel, item.type)} ${item.slug} ${itemTitle(item, draftOverrides[item.id])}`.toLowerCase().includes(needle)
    })
  }, [items, query, channelFilter, draftOverrides])

  const groupedItems = useMemo(() => {
    const groups = new Map<string, AdminContentItem[]>()
    for (const item of filteredItems) {
      groups.set(item.channel, [...(groups.get(item.channel) ?? []), item])
    }
    return [...groups.entries()]
  }, [filteredItems])

  const requireCsrf = useCallback(() => {
    if (session.status !== 'authenticated') throw new Error('登录状态已失效')
    return session.csrfToken
  }, [session])

  const runAction = useCallback(async (action: string, task: () => Promise<void>) => {
    setBusyAction(action)
    setFeedback(null)
    try {
      await task()
    } catch (error) {
      setFeedback({ kind: 'error', text: errorMessage(error) })
    } finally {
      setBusyAction(null)
    }
  }, [])

  const applyOverrideForItem = useCallback((item: AdminContentItem, patch: Partial<DraftOverride>) => {
    setDraftOverrides((current) => {
      const prev = current[item.id] ?? {
        slug: item.draftSlug ?? item.slug,
        sortOrder: item.draftSortOrder ?? item.sortOrder,
        data: editableData(item),
      }
      return {
        ...current,
        [item.id]: {
          slug: patch.slug ?? prev.slug,
          sortOrder: patch.sortOrder ?? prev.sortOrder,
          data: patch.data ?? prev.data,
        },
      }
    })
  }, [])

  const upsertSavedItem = useCallback((updated: AdminContentItem, clearDraftOverride = true) => {
    setItems((current) => current.map((item) => (item.id === updated.id ? updated : item)))
    if (clearDraftOverride) {
      setDraftOverrides((current) => {
        if (!(updated.id in current)) return current
        const next = { ...current }
        delete next[updated.id]
        return next
      })
    }
  }, [])

  const handleLoggedIn = (remoteSession: AdminSession) => {
    if (!remoteSession.user || !remoteSession.csrfToken) return
    setBootError('')
    setSession({ status: 'authenticated', username: remoteSession.user.username, csrfToken: remoteSession.csrfToken })
    void Promise.all([loadItems(), loadMedia()]).catch((error) => setBootError(errorMessage(error)))
  }

  const handleLogout = () => runAction('logout', async () => {
    await logoutAdmin(requireCsrf())
    setSession({ status: 'unauthenticated' })
    setItems([])
    setDraftOverrides({})
    setSelectedId(null)
  })

  const saveOneOverride = useCallback(async (item: AdminContentItem, override: DraftOverride, csrf: string) => {
    const parsedSort = Number(override.sortOrder)
    if (!Number.isInteger(parsedSort) || parsedSort < -9999 || parsedSort > 9999) {
      throw new Error(`「${itemTitle(item, override)}」的排序值必须是 -9999 到 9999 的整数`)
    }
    const prepared = prepareContentForSave(item.type, override.slug, override.data)
    return saveAdminDraft(item.id, {
      slug: override.slug.trim(),
      sortOrder: parsedSort,
      data: prepared,
    }, csrf)
  }, [])

  const handleSaveAllDrafts = () => {
    if (dirtyIds.length === 0 && !selected) return
    void runAction('save-all', async () => {
      const csrf = requireCsrf()
      const targets = dirtyIds.length > 0
        ? dirtyIds
        : selected
          ? [selected.id]
          : []
      let savedCount = 0
      for (const id of targets) {
        const item = items.find((entry) => entry.id === id)
        if (!item) continue
        const override = draftOverrides[id] ?? {
          slug: item.draftSlug ?? item.slug,
          sortOrder: item.draftSortOrder ?? item.sortOrder,
          data: editableData(item),
        }
        const updated = await saveOneOverride(item, override, csrf)
        upsertSavedItem(updated, true)
        savedCount++
      }
      setFeedback({ kind: 'ok', text: `已保存 ${savedCount} 项草稿；公开页面暂未变化，点「一键发布」即上线。` })
    })
  }

  const handlePublishAll = () => {
    void runAction('publish-all', async () => {
      const csrf = requireCsrf()
      const targetIds = new Set<string>([
        ...dirtyIds,
        ...pendingPublishItems.map((item) => item.id),
      ])
      if (targetIds.size === 0 && selected) {
        targetIds.add(selected.id)
      }
      let publishedCount = 0
      for (const id of targetIds) {
        const item = items.find((entry) => entry.id === id)
        if (!item) continue
        const override = draftOverrides[id]
        if (override) {
          await saveOneOverride(item, override, csrf)
        }
        const published = await publishAdminContent(id, csrf)
        upsertSavedItem(published, true)
        publishedCount++
      }
      if (selectedId && targetIds.has(selectedId)) {
        await loadRevisions(selectedId)
      }
      setFeedback({ kind: 'ok', text: `已发布 ${publishedCount} 项修改，公开页面立即生效。` })
    })
  }

  const handleSaveSingleDraft = () => {
    if (!selected) return
    void runAction('save', async () => {
      const csrf = requireCsrf()
      const override = draftOverrides[selected.id] ?? {
        slug: selected.draftSlug ?? selected.slug,
        sortOrder: selected.draftSortOrder ?? selected.sortOrder,
        data: editableData(selected),
      }
      const updated = await saveOneOverride(selected, override, csrf)
      upsertSavedItem(updated, true)
      setFeedback({ kind: 'ok', text: '草稿已保存。' })
    })
  }

  const handlePublishSingle = () => {
    if (!selected) return
    void runAction('publish-one', async () => {
      const csrf = requireCsrf()
      const override = draftOverrides[selected.id]
      if (override) {
        await saveOneOverride(selected, override, csrf)
      }
      const published = await publishAdminContent(selected.id, csrf)
      upsertSavedItem(published, true)
      await loadRevisions(published.id)
      setFeedback({ kind: 'ok', text: `已发布为版本 ${published.version}，公开页面立即生效。` })
    })
  }

  const handleUnpublish = () => {
    if (!selected) return
    if (!window.confirm('下架后公开页面会立即隐藏这条内容。确认下架吗？')) return
    void runAction('unpublish', async () => {
      const updated = await unpublishAdminContent(selected.id, requireCsrf())
      upsertSavedItem(updated, true)
      setFeedback({ kind: 'ok', text: '已下架；内容仍保留在后台目录。' })
    })
  }

  const handleDelete = () => {
    if (!selected) return
    if (!window.confirm(`删除「${itemTitle(selected, activeOverride)}」是不可逆操作。确认删除吗？`)) return
    void runAction('delete', async () => {
      await deleteAdminContent(selected.id, requireCsrf())
      const remaining = items.filter((item) => item.id !== selected.id)
      setItems(remaining)
      setDraftOverrides((current) => {
        const next = { ...current }
        delete next[selected.id]
        return next
      })
      if (remaining[0]) {
        selectItem(remaining[0])
      } else {
        setSelectedId(null)
        setRevisions([])
      }
      setDrawerOpen(false)
      setFeedback({ kind: 'ok', text: '内容已删除。' })
    })
  }

  const handleRestore = (version: number) => {
    if (!selected) return
    if (!window.confirm(`把版本 ${version} 恢复为草稿？`)) return
    void runAction(`restore-${version}`, async () => {
      const updated = await restoreAdminRevision(selected.id, version, requireCsrf())
      upsertSavedItem(updated, true)
      setFeedback({ kind: 'ok', text: `版本 ${version} 已恢复为草稿；可预览后点击「一键发布」。` })
    })
  }

  const uploadFilesToLibrary = useCallback(async (
    files: File[],
    bindTarget?: { item: AdminContentItem; targetField: HeroImageTarget },
  ) => {
    const valid = files.filter(isSupportedImageFile)
    if (valid.length === 0) {
      setFeedback({ kind: 'error', text: '仅支持 JPG、PNG 或静态 WebP 图片' })
      return
    }
    const csrf = requireCsrf()
    let lastAsset: AdminMediaAsset | null = null
    for (const file of valid) {
      const asset = await uploadAdminMedia(file, csrf)
      lastAsset = asset
      setMediaAssets((current) => [asset, ...current.filter((item) => item.id !== asset.id)])
    }
    setMediaError('')
    if (!lastAsset) return
    if (bindTarget && canBindMediaToType(bindTarget.item.type)) {
      const baseData = draftOverrides[bindTarget.item.id]?.data ?? editableData(bindTarget.item)
      const nextData = bindMediaToContent(bindTarget.item.type, baseData, lastAsset, bindTarget.targetField)
      applyOverrideForItem(bindTarget.item, { data: nextData })
      setFeedback({
        kind: 'ok',
        text: `已上传并换上新图（${lastAsset.width}×${lastAsset.height} WebP）；点顶部「一键发布」立即上线。`,
      })
    } else {
      setFeedback({
        kind: 'ok',
        text: valid.length > 1
          ? `已上传 ${valid.length} 张图片到媒体库（均已转 WebP）。`
          : `图片已上传到媒体库（${lastAsset.width}×${lastAsset.height} WebP）。`,
      })
    }
  }, [requireCsrf, draftOverrides, applyOverrideForItem])

  const handleMediaInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.currentTarget.files ?? [])]
    event.currentTarget.value = ''
    if (files.length === 0) return
    void runAction('upload-media', () => uploadFilesToLibrary(files))
  }

  const handleMediaZoneDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    setMediaDragOver(false)
    if (busyAction !== null) return
    const files = [...event.dataTransfer.files]
    if (files.length > 0) void runAction('upload-media', () => uploadFilesToLibrary(files))
  }

  const handleBindMedia = (asset: AdminMediaAsset, targetField: HeroImageTarget = 'bgImage') => {
    if (!selected) return
    void runAction('bind-media', async () => {
      const nextData = bindMediaToContent(selected.type, activeData, asset, targetField)
      applyOverrideForItem(selected, { data: nextData })
      setFeedback({ kind: 'ok', text: '已更换图片，画布已同步更新；点「一键发布」立即上线。' })
    })
  }

  const handleCreateFromForm = (event: FormEvent) => {
    event.preventDefault()
    const option = CONTENT_TYPE_OPTIONS[createType]
    if (!option) return
    void runAction('create', async () => {
      const parsedSortOrder = Number(createSortOrder)
      if (!Number.isInteger(parsedSortOrder)) throw new Error('排序值必须是整数')
      const template = cloneContentRecord(option.template)
      const normalizedSlug = createSlug.trim()
      if (typeof template.id === 'string') template.id = normalizedSlug
      if (typeof template.key === 'string') template.key = normalizedSlug
      const created = await createAdminContent({
        channel: option.channel,
        type: option.type,
        slug: normalizedSlug,
        sortOrder: parsedSortOrder,
        data: template,
      }, requireCsrf())
      setCreateOpen(false)
      setCreateSlug('')
      setItems((current) => [...current, created])
      applyOverrideForItem(created, {
        slug: created.slug,
        sortOrder: created.sortOrder,
        data: cloneContentRecord(created.data),
      })
      selectItem(created)
      if (option.channel === 'life' || option.channel === 'study' || option.channel === 'thoughts' || option.channel === 'tech') {
        setSurface(option.channel)
      }
      setDrawerTab('item')
      setFeedback({ kind: 'ok', text: '已新建内容并铺到页面上，你可以直接点击画布上的文字进行改写！' })
    })
  }

  // 直接画布模式上下文：支持在真实网页任何位置点击改字、点击/拖拽换图、板块内快建与打开详情抽屉
  const inlineContext = useMemo<InlineEditContextValue>(() => ({
    updateTarget(target, updater) {
      const item = resolveInlineTarget(items, target, draftOverrides)
      if (!item) return
      const currentData = draftOverrides[item.id]?.data ?? editableData(item)
      const nextData = updater(cloneContentRecord(currentData))
      applyOverrideForItem(item, { data: nextData })
      setSelectedId(item.id)
    },
    async uploadImageToTarget(target, file, imageField = 'bgImage') {
      const item = resolveInlineTarget(items, target, draftOverrides)
      if (!item) return
      const key = `${targetKey(target)}:${imageField}`
      setUploadingKey(key)
      setFeedback(null)
      try {
        await uploadFilesToLibrary([file], { item, targetField: imageField as HeroImageTarget })
        setSelectedId(item.id)
      } catch (error) {
        setFeedback({ kind: 'error', text: errorMessage(error) })
      } finally {
        setUploadingKey(null)
      }
    },
    clearImageTarget(target, imageField = 'bgImage') {
      const item = resolveInlineTarget(items, target, draftOverrides)
      if (!item) return
      const currentData = cloneContentRecord(draftOverrides[item.id]?.data ?? editableData(item))
      if (imageField === 'shot') delete currentData.shot
      else currentData[imageField] = ''
      applyOverrideForItem(item, { data: currentData })
      setSelectedId(item.id)
      setFeedback({ kind: 'ok', text: '已清除自定义图片，画布已恢复默认视觉。' })
    },
    async createInlineItem(channel, type, preset) {
      const option = CONTENT_TYPE_OPTIONS.find((opt) => opt.channel === channel && opt.type === type)
      if (!option) return
      await runAction(`inline-create-${type}`, async () => {
        const csrf = requireCsrf()
        const uniqueSlug = `${type.split('_')[1] || type}-${Date.now().toString(36)}`
        const template = cloneContentRecord(preset ?? option.template)
        if (typeof template.id === 'string') template.id = uniqueSlug
        if (typeof template.key === 'string') template.key = uniqueSlug
        const existingInType = items.filter((item) => item.channel === channel && item.type === type)
        const minSort = existingInType.reduce((acc, item) => Math.min(acc, item.sortOrder), 1)
        const nextSortOrder = minSort - 1
        const created = await createAdminContent({
          channel,
          type,
          slug: uniqueSlug,
          sortOrder: nextSortOrder,
          data: template,
        }, csrf)
        setItems((current) => [created, ...current])
        applyOverrideForItem(created, {
          slug: created.slug,
          sortOrder: created.sortOrder,
          data: cloneContentRecord(created.data),
        })
        selectItem(created)
        setSurface(channel)
        setFeedback({ kind: 'ok', text: '已就地新增一条占位卡片，直接点击卡片上的文字或图片就能改写！' })
      })
    },
    openInspector(target: InlineTarget) {
      const item = resolveInlineTarget(items, target, draftOverrides)
      if (!item) return
      selectItem(item)
      setDrawerTab('item')
      setDrawerOpen(true)
    },
    notifyError(message: string) {
      setFeedback({ kind: 'error', text: message })
    },
    uploadingKey,
  }), [items, draftOverrides, uploadingKey, applyOverrideForItem, uploadFilesToLibrary, runAction, requireCsrf, selectItem])

  if (!apiConfigured) {
    return (
      <main className="admin-login">
        <section className="admin-login__card">
          <p className="admin-kicker">Content Admin</p>
          <h1>尚未配置内容 API</h1>
          <p className="admin-muted">请在 <code>.env.local</code> 中设置 <code>VITE_API_BASE_URL</code>，例如 <code>http://localhost:8080</code>，然后重启 Vite。</p>
        </section>
      </main>
    )
  }

  if (session.status === 'loading') {
    return <main className="admin-login"><p className="admin-muted">正在检查登录状态…</p></main>
  }

  if (session.status === 'unauthenticated') {
    return (
      <>
        {bootError && <div className="admin-boot-error">{bootError}</div>}
        <LoginPanel onLoggedIn={handleLoggedIn} />
      </>
    )
  }

  const pendingCount = new Set([...dirtyIds, ...pendingPublishItems.map((i) => i.id)]).size

  return (
    <div className="studio-shell">
      <header className="studio-bar">
        <div className="studio-bar__left">
          <span className="studio-bar__badge">所见即所得 · 直接画布</span>
          <div className="studio-bar__channels" role="group" aria-label="切换编辑频道">
            {SURFACE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`admin-chip ${surface === tab.id ? 'admin-chip--active' : ''}`}
                onClick={() => setSurface(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="studio-bar__viewport admin-desktop-only" role="group" aria-label="切换画布宽度">
            <button
              type="button"
              className={`admin-chip ${viewportMode === 'desktop' ? 'admin-chip--active' : ''}`}
              onClick={() => setViewportMode('desktop')}
            >
              桌面全宽
            </button>
            <button
              type="button"
              className={`admin-chip ${viewportMode === 'mobile' ? 'admin-chip--active' : ''}`}
              onClick={() => setViewportMode('mobile')}
            >
              手机 390px
            </button>
          </div>
        </div>

        <div className="studio-bar__right">
          <span className="studio-bar__status">
            {dirtyIds.length > 0
              ? `${dirtyIds.length} 处未保存改动`
              : pendingCount > 0
                ? `${pendingCount} 项待发布`
                : '已与线上同步'}
          </span>
          <button
            type="button"
            className="admin-button"
            disabled={busyAction !== null || (dirtyIds.length === 0 && !selected)}
            onClick={handleSaveAllDrafts}
          >
            {busyAction === 'save-all' ? '保存中…' : '保存草稿'}
          </button>
          <button
            type="button"
            className="admin-button admin-button--primary"
            disabled={busyAction !== null || items.length === 0}
            onClick={handlePublishAll}
          >
            {busyAction === 'publish-all' ? '发布中…' : '一键发布'}
          </button>
          <button
            type="button"
            className="admin-button admin-button--ghost"
            onClick={() => {
              setDrawerTab('list')
              setDrawerOpen(true)
            }}
          >
            目录（{items.length}）
          </button>
          <button
            type="button"
            className="admin-button admin-button--ghost"
            onClick={() => {
              setDrawerTab('media')
              setDrawerOpen(true)
            }}
          >
            媒体库
          </button>
          <a className="admin-button admin-button--ghost" href="/">返回网站</a>
          <button className="admin-button admin-button--ghost" type="button" onClick={handleLogout} disabled={busyAction !== null}>退出</button>
        </div>
      </header>

      {feedback && (
        <div className={`studio-toast ${feedback.kind === 'error' ? 'studio-toast--error' : 'studio-toast--ok'}`} role="status">
          <span>{feedback.text}</span>
          <button type="button" className="studio-toast__close" aria-label="关闭提示" onClick={() => setFeedback(null)}>×</button>
        </div>
      )}

      <main className={`studio-canvas-scroll ${viewportMode === 'mobile' ? 'studio-canvas-scroll--mobile' : ''}`} ref={canvasRef}>
        <div
          className={`studio-canvas ${viewportMode === 'mobile' ? 'studio-canvas--mobile' : ''}`}
          onClickCapture={(event) => {
            const target = event.target instanceof Element ? event.target.closest('a') : null
            if (!target) return
            const href = target.getAttribute('href') || ''
            event.preventDefault()
            if (href.startsWith('#')) {
              const id = href.slice(1)
              const el = id ? canvasRef.current?.querySelector<HTMLElement>(`#${CSS.escape(id)}`) : null
              el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
          }}
        >
          <SiteContentContext.Provider value={canvasSiteContent}>
            <InlineEditContext.Provider value={inlineContext}>
              {surface === 'portal' ? (
                <Portal
                  initialChannel="tech"
                  onSelect={(next) => setSurface(next)}
                  onClose={() => setSurface('tech')}
                />
              ) : (
                <div className="studio-page">
                  <Nav
                    channel={surface}
                    onChannelChange={(next) => setSurface(next)}
                    onOpenPortal={() => setSurface('portal')}
                  />
                  {surface === 'tech' && (
                    <>
                      <Hero />
                      <DovesBreak />
                      <Projects />
                      <About />
                    </>
                  )}
                  <Suspense fallback={<div className="channel-loading">正在渲染频道…</div>}>
                    {surface === 'life' && <LifeView />}
                    {surface === 'study' && <StudyView />}
                    {surface === 'thoughts' && <ThoughtsView />}
                  </Suspense>
                  <Contact
                    channel={surface}
                    receipt={null}
                    onReplay={() => canvasRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                    onOpenPortal={() => setSurface('portal')}
                  />
                </div>
              )}
            </InlineEditContext.Provider>
          </SiteContentContext.Provider>
        </div>
      </main>

      {drawerOpen && (
        <div className="studio-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <aside
            className="studio-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="条目属性、目录与媒体库"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="studio-drawer__head">
              <div className="studio-drawer__tabs" role="tablist">
                <button
                  type="button"
                  className={`admin-chip ${drawerTab === 'item' ? 'admin-chip--active' : ''}`}
                  onClick={() => setDrawerTab('item')}
                >
                  当前条目详情
                </button>
                <button
                  type="button"
                  className={`admin-chip ${drawerTab === 'list' ? 'admin-chip--active' : ''}`}
                  onClick={() => setDrawerTab('list')}
                >
                  全部目录（{items.length}）
                </button>
                <button
                  type="button"
                  className={`admin-chip ${drawerTab === 'media' ? 'admin-chip--active' : ''}`}
                  onClick={() => setDrawerTab('media')}
                >
                  媒体库（{mediaAssets.length}）
                </button>
              </div>
              <button type="button" className="admin-button admin-button--ghost" onClick={() => setDrawerOpen(false)}>
                关闭
              </button>
            </div>

            <div className="studio-drawer__body">
              {drawerTab === 'list' && (
                <div className="studio-drawer__section">
                  <div className="admin-sidebar__tools">
                    <input aria-label="搜索内容" placeholder="搜索标题 / slug / 类型" value={query} onChange={(event) => setQuery(event.target.value)} />
                    <button className="admin-button admin-button--primary" type="button" onClick={() => setCreateOpen((open) => !open)}>
                      {createOpen ? '收起' : '新建'}
                    </button>
                  </div>
                  <div className="admin-channel-tabs" role="group" aria-label="按频道筛选目录">
                    {CHANNEL_FILTERS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`admin-chip ${channelFilter === opt.id ? 'admin-chip--active' : ''}`}
                        onClick={() => setChannelFilter(opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  {createOpen && (
                    <form className="admin-create" onSubmit={handleCreateFromForm}>
                      <label>
                        类型
                        <select value={createType} onChange={(event) => setCreateType(Number(event.target.value))}>
                          {CONTENT_TYPE_OPTIONS.map((option, index) => <option key={option.label} value={index}>{option.label}</option>)}
                        </select>
                      </label>
                      <label>
                        slug
                        <input value={createSlug} placeholder="lowercase-slug" onChange={(event) => setCreateSlug(event.target.value)} required />
                      </label>
                      <label>
                        排序
                        <input value={createSortOrder} inputMode="numeric" onChange={(event) => setCreateSortOrder(event.target.value)} required />
                      </label>
                      <button className="admin-button admin-button--primary" type="submit" disabled={busyAction !== null}>创建草稿</button>
                    </form>
                  )}
                  <nav className="admin-list" aria-label="内容列表">
                    {groupedItems.map(([channel, channelItems]) => (
                      <section key={channel}>
                        <h2>{CHANNEL_LABELS[channel] ?? channel}</h2>
                        {channelItems.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className={`admin-list__item ${item.id === selectedId ? 'admin-list__item--active' : ''}`}
                            onClick={() => {
                              selectItem(item)
                              if (item.channel === 'life' || item.channel === 'study' || item.channel === 'thoughts' || item.channel === 'tech') {
                                setSurface(item.channel)
                              }
                              setDrawerTab('item')
                            }}
                          >
                            <span>{itemTitle(item, draftOverrides[item.id])}</span>
                            <small>
                              {TYPE_LABELS[item.type] ?? item.type} · {statusLabel(item.status)}
                              {draftOverrides[item.id] ? ' · 画布已改' : item.draftData ? ' · 有草稿' : ''}
                            </small>
                          </button>
                        ))}
                      </section>
                    ))}
                  </nav>
                </div>
              )}

              {drawerTab === 'item' && selected && (
                <div className="studio-drawer__section">
                  <div className="admin-editor__head studio-drawer__item-head">
                    <div>
                      <p className="admin-kicker">{typeLabel(selected.channel, selected.type)}</p>
                      <h2>{itemTitle(selected, activeOverride)}</h2>
                      <p className="admin-muted">
                        {statusLabel(selected.status)} · 版本 {selected.version}
                        {activeOverride ? ' · 有未保存改动' : selected.draftData ? ' · 有未发布草稿' : ''}
                        {selected.publishedAt ? ` · 发布于 ${formatTime(selected.publishedAt)}` : ''}
                      </p>
                    </div>
                    <div className="admin-actions">
                      <button className="admin-button" type="button" onClick={handleSaveSingleDraft} disabled={busyAction !== null}>保存本条</button>
                      <button className="admin-button admin-button--primary" type="button" onClick={handlePublishSingle} disabled={busyAction !== null}>发布本条</button>
                      <button className="admin-button" type="button" onClick={handleUnpublish} disabled={busyAction !== null || selected.status !== 'published'}>下架</button>
                      <button className="admin-button admin-button--danger" type="button" onClick={handleDelete} disabled={busyAction !== null || selected.status === 'published'}>删除</button>
                    </div>
                  </div>

                  <details className="admin-meta-details" open={!['hero', 'tech_about', 'site_settings'].includes(selected.type)}>
                    <summary>标识与排序（slug: {activeSlug} · 排序 {activeSortOrder}）</summary>
                    <div className="admin-fields">
                      <label>
                        页面标识（slug）
                        <input
                          value={activeSlug}
                          disabled={busyAction !== null}
                          onChange={(event) => applyOverrideForItem(selected, { slug: event.target.value })}
                        />
                      </label>
                      <label>
                        排序
                        <input
                          value={activeSortOrder}
                          inputMode="numeric"
                          disabled={busyAction !== null}
                          onChange={(event) => applyOverrideForItem(selected, {
                            sortOrder: Number.isNaN(Number(event.target.value)) ? 0 : Number(event.target.value),
                          })}
                        />
                      </label>
                    </div>
                  </details>

                  <ContentForm
                    channel={selected.channel}
                    type={selected.type}
                    data={activeData}
                    disabled={busyAction !== null}
                    uploading={busyAction === 'upload-media'}
                    onChange={(nextData) => applyOverrideForItem(selected, { data: nextData })}
                    onUploadAndBind={(file, targetField = 'bgImage') =>
                      runAction('upload-media', () => uploadFilesToLibrary([file], { item: selected, targetField }))
                    }
                    onInvalidFile={(text) => setFeedback({ kind: 'error', text })}
                  />

                  <section className="admin-revisions">
                    <div className="admin-revisions__head">
                      <h3>发布版本</h3>
                      <button className="admin-button admin-button--ghost" type="button" onClick={() => void loadRevisions(selected.id)}>刷新</button>
                    </div>
                    {revisions.length > 0 ? (
                      <ol>
                        {revisions.map((revision) => (
                          <li key={revision.version}>
                            <span>v{revision.version} · {formatTime(revision.createdAt)}</span>
                            <button className="admin-button admin-button--ghost" type="button" onClick={() => handleRestore(revision.version)} disabled={busyAction !== null}>恢复为草稿</button>
                          </li>
                        ))}
                      </ol>
                    ) : <p className="admin-muted">还没有已发布版本。</p>}
                  </section>
                </div>
              )}

              {drawerTab === 'item' && !selected && (
                <p className="admin-muted">请在「全部目录」或画布中选一条内容。</p>
              )}

              {drawerTab === 'media' && (
                <section
                  className={`admin-media ${mediaDragOver ? 'admin-media--drag-over' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault()
                    if (busyAction === null) setMediaDragOver(true)
                  }}
                  onDragEnter={(e) => {
                    e.preventDefault()
                    if (busyAction === null) setMediaDragOver(true)
                  }}
                  onDragLeave={(e) => {
                    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
                    setMediaDragOver(false)
                  }}
                  onDrop={handleMediaZoneDrop}
                  aria-label="图片媒体库"
                >
                  <div className="admin-media__head">
                    <div>
                      <h3>图片媒体库</h3>
                      <p className="admin-muted">拖拽图片到这里上传；选好后可直接一键应用到当前条目（{selected ? itemTitle(selected, activeOverride) : '未选条目'}）。</p>
                    </div>
                    <label className={`admin-button admin-button--primary admin-upload ${busyAction !== null ? 'admin-upload--disabled' : ''}`}>
                      {busyAction === 'upload-media' ? '上传中…' : '上传图片'}
                      <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={handleMediaInputChange} disabled={busyAction !== null} />
                    </label>
                  </div>
                  {mediaError && <p className="admin-alert admin-alert--error">媒体库加载失败：{mediaError}</p>}
                  {mediaAssets.length > 0 ? (
                    <div className="admin-media__grid">
                      {mediaAssets.map((asset) => (
                        <figure className="admin-media-card" key={asset.id}>
                          <img src={asset.publicUrl} alt="" loading="lazy" />
                          <figcaption>
                            <span>{asset.width}×{asset.height} · {Math.max(1, Math.round(asset.sizeBytes / 1024))} KB</span>
                            <span className="admin-media-card__actions">
                              {selected?.type === 'hero' ? (
                                <>
                                  <button className="admin-button admin-button--ghost" type="button" onClick={() => handleBindMedia(asset, 'bgImage')} disabled={busyAction !== null}>设为背景图</button>
                                  {selected.channel === 'tech' && (
                                    <>
                                      <button className="admin-button admin-button--ghost" type="button" onClick={() => handleBindMedia(asset, 'avatarImage')} disabled={busyAction !== null}>设为头像</button>
                                      <button className="admin-button admin-button--ghost" type="button" onClick={() => handleBindMedia(asset, 'dovesImage')} disabled={busyAction !== null}>设为白鸽图</button>
                                    </>
                                  )}
                                </>
                              ) : (
                                <button
                                  className="admin-button admin-button--ghost"
                                  type="button"
                                  onClick={() => handleBindMedia(asset, 'bgImage')}
                                  disabled={busyAction !== null || !selected || !canBindMediaToType(selected.type)}
                                >
                                  设为当前图片
                                </button>
                              )}
                              <button
                                className="admin-button admin-button--ghost"
                                type="button"
                                onClick={() => void navigator.clipboard.writeText(asset.publicUrl).then(() => setFeedback({ kind: 'ok', text: '图片 URL 已复制。' }))}
                                disabled={busyAction !== null}
                              >
                                复制 URL
                              </button>
                              <button
                                className="admin-button admin-button--ghost"
                                type="button"
                                onClick={() => {
                                  if (!window.confirm('删除这张图片？已被内容引用时后端会拒绝。')) return
                                  void runAction(`delete-media-${asset.id}`, async () => {
                                    await deleteAdminMedia(asset.id, requireCsrf())
                                    setMediaAssets((current) => current.filter((item) => item.id !== asset.id))
                                    setFeedback({ kind: 'ok', text: '图片已删除。' })
                                  })
                                }}
                                disabled={busyAction !== null}
                              >
                                删除
                              </button>
                            </span>
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  ) : !mediaError && <p className="admin-muted">还没有上传图片，可以直接拖进来。</p>}
                </section>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
