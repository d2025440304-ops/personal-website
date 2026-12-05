import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react'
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
import ContentForm from './ContentForm'
import {
  cloneContentRecord,
  isContentRecord,
  isSupportedImageFile,
  prepareContentForSave,
  serializeContent,
  type ContentRecord,
} from './contentFormState'
import { CHANNEL_LABELS, CONTENT_TYPE_OPTIONS, TYPE_LABELS, typeLabel } from './contentTypes'
import { bindMediaToContent, canBindMediaToType } from './mediaBinding'
import './admin.css'

type SessionState =
  | { status: 'loading' }
  | { status: 'unauthenticated' }
  | { status: 'authenticated'; username: string; csrfToken: string }

type Feedback = {
  kind: 'ok' | 'error'
  text: string
} | null

function editableData(item: AdminContentItem): ContentRecord {
  return cloneContentRecord(item.draftData ?? item.data)
}

function serializedEditableData(item: AdminContentItem) {
  return serializeContent(editableData(item))
}

function editableMetadata(item: AdminContentItem) {
  return {
    slug: item.draftSlug ?? item.slug,
    sortOrder: String(item.draftSortOrder ?? item.sortOrder),
  }
}

function itemTitle(item: AdminContentItem) {
  const data = item.draftData ?? item.data
  if (!isContentRecord(data)) return item.slug
  for (const key of ['title', 'name', 'quote', 'label', 'lede']) {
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
        <p className="admin-kicker">Content Admin</p>
        <h1>内容后台</h1>
        <p className="admin-muted">登录后可以编辑草稿；只有点击「发布」才会立即改变公开页面。</p>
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
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editorData, setEditorData] = useState<ContentRecord>({})
  const [slug, setSlug] = useState('')
  const [sortOrder, setSortOrder] = useState('100')
  const [query, setQuery] = useState('')
  const [revisions, setRevisions] = useState<AdminRevision[]>([])
  const [mediaAssets, setMediaAssets] = useState<AdminMediaAsset[]>([])
  const [mediaError, setMediaError] = useState('')
  const [mediaDragOver, setMediaDragOver] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [createType, setCreateType] = useState(0)
  const [createSlug, setCreateSlug] = useState('')
  const [createSortOrder, setCreateSortOrder] = useState('100')
  const [mobilePane, setMobilePane] = useState<'list' | 'editor'>('list')
  const revisionSeq = useRef(0)

  const applyItem = useCallback((item: AdminContentItem) => {
    setSelectedId(item.id)
    setSlug(item.draftSlug ?? item.slug)
    setSortOrder(String(item.draftSortOrder ?? item.sortOrder))
    setEditorData(editableData(item))
  }, [])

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
    applyItem(item)
    void loadRevisions(item.id)
  }, [applyItem, loadRevisions])

  const loadItems = useCallback(async (preferredId?: string) => {
    const list = await listAdminContent()
    setItems(list)
    const target = (preferredId ? list.find((item) => item.id === preferredId) : undefined) ?? list[0]
    if (target) {
      selectItem(target)
    } else {
      setSelectedId(null)
      setEditorData({})
      setRevisions([])
    }
  }, [selectItem])

  const loadMedia = useCallback(async () => {
    try {
      setMediaAssets(await listAdminMedia())
      setMediaError('')
    } catch (error) {
      // 媒体库是编辑器辅助能力；接口故障不能伪装成“空媒体库”，也不应阻断文本内容编辑。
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

  const selected = items.find((item) => item.id === selectedId) ?? null
  const selectedMetadata = selected ? editableMetadata(selected) : null
  const editorDirty = selected !== null && selectedMetadata !== null && (
    serializeContent(editorData) !== serializedEditableData(selected)
    || slug !== selectedMetadata.slug
    || sortOrder !== selectedMetadata.sortOrder
  )

  const filteredItems = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return items
    return items.filter((item) => `${typeLabel(item.channel, item.type)} ${item.slug} ${itemTitle(item)}`.toLowerCase().includes(needle))
  }, [items, query])

  const groupedItems = useMemo(() => {
    const groups = new Map<string, AdminContentItem[]>()
    for (const item of filteredItems) {
      const key = item.channel
      groups.set(key, [...(groups.get(key) ?? []), item])
    }
    return [...groups.entries()]
  }, [filteredItems])

  const upsertItem = useCallback((updated: AdminContentItem) => {
    setItems((current) => current.map((item) => item.id === updated.id ? updated : item))
    applyItem(updated)
  }, [applyItem])

  const requireCsrf = () => {
    if (session.status !== 'authenticated') throw new Error('登录状态已失效')
    return session.csrfToken
  }

  const runAction = async (action: string, task: () => Promise<void>) => {
    setBusyAction(action)
    setFeedback(null)
    try {
      await task()
    } catch (error) {
      setFeedback({ kind: 'error', text: errorMessage(error) })
    } finally {
      setBusyAction(null)
    }
  }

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
    setSelectedId(null)
  })

  const handleSaveDraft = () => {
    if (!selected) return
    void runAction('save', async () => {
      const parsedSortOrder = Number(sortOrder)
      if (!Number.isInteger(parsedSortOrder) || parsedSortOrder < -9999 || parsedSortOrder > 9999) {
        throw new Error('排序值必须是 -9999 到 9999 之间的整数')
      }
      const prepared = prepareContentForSave(selected.type, slug, editorData)
      const updated = await saveAdminDraft(selected.id, {
        slug: slug.trim(),
        sortOrder: parsedSortOrder,
        data: prepared,
      }, requireCsrf())
      upsertItem(updated)
      setFeedback({ kind: 'ok', text: '草稿已保存；公开页面还没有变化。' })
    })
  }

  const handlePublish = () => {
    if (!selected) return
    if (!window.confirm('发布会立即改变公开页面。确认发布当前草稿吗？')) return
    void runAction('publish', async () => {
      const updated = await publishAdminContent(selected.id, requireCsrf())
      upsertItem(updated)
      await loadRevisions(updated.id)
      setFeedback({ kind: 'ok', text: `已发布为版本 ${updated.version}，公开页面立即生效。` })
    })
  }

  const handleUnpublish = () => {
    if (!selected) return
    if (!window.confirm('下架后公开页面会立即隐藏这条内容。确认下架吗？')) return
    void runAction('unpublish', async () => {
      const updated = await unpublishAdminContent(selected.id, requireCsrf())
      upsertItem(updated)
      setFeedback({ kind: 'ok', text: '已下架；内容仍保留在后台。' })
    })
  }

  const handleDelete = () => {
    if (!selected) return
    if (!window.confirm(`删除「${itemTitle(selected)}」是不可逆操作。确认删除吗？`)) return
    void runAction('delete', async () => {
      await deleteAdminContent(selected.id, requireCsrf())
      const remaining = items.filter((item) => item.id !== selected.id)
      setItems(remaining)
      if (remaining[0]) selectItem(remaining[0])
      else {
        setSelectedId(null)
        setEditorData({})
        setRevisions([])
      }
      setFeedback({ kind: 'ok', text: '内容已删除。' })
    })
  }

  const handleRestore = (version: number) => {
    if (!selected) return
    if (!window.confirm(`把版本 ${version} 恢复为草稿？公开页面不会立即变化，仍需再次发布。`)) return
    void runAction(`restore-${version}`, async () => {
      const updated = await restoreAdminRevision(selected.id, version, requireCsrf())
      upsertItem(updated)
      setFeedback({ kind: 'ok', text: `版本 ${version} 已恢复为草稿；请检查后再发布。` })
    })
  }

  const uploadFilesToLibrary = async (files: File[], bindLatestToSelected: boolean) => {
    const valid = files.filter(isSupportedImageFile)
    if (valid.length === 0) {
      setFeedback({ kind: 'error', text: '仅支持 JPG、PNG 或静态 WebP 图片' })
      return
    }
    await runAction('upload-media', async () => {
      const csrf = requireCsrf()
      let lastAsset: AdminMediaAsset | null = null
      for (const file of valid) {
        const asset = await uploadAdminMedia(file, csrf)
        lastAsset = asset
        setMediaAssets((current) => [asset, ...current.filter((item) => item.id !== asset.id)])
      }
      setMediaError('')
      if (!lastAsset) return
      if (bindLatestToSelected && selected && canBindMediaToType(selected.type)) {
        setEditorData((current) => bindMediaToContent(selected.type, current, lastAsset))
        setFeedback({
          kind: 'ok',
          text: `图片已处理为 WebP（${lastAsset.width}×${lastAsset.height}）并填入当前条目；仍需保存草稿，发布后才会公开。`,
        })
      } else {
        setFeedback({
          kind: 'ok',
          text: valid.length > 1
            ? `已上传 ${valid.length} 张图片，均已转为 WebP。`
            : `图片已处理为 WebP（${lastAsset.width}×${lastAsset.height}）。`,
        })
      }
    })
  }

  const handleMediaInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.currentTarget.files ?? [])]
    event.currentTarget.value = ''
    if (files.length === 0) return
    void uploadFilesToLibrary(files, false)
  }

  const handleMediaZoneDragOver = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    if (busyAction === null) setMediaDragOver(true)
  }

  const handleMediaZoneDragLeave = (event: DragEvent<HTMLElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setMediaDragOver(false)
  }

  const handleMediaZoneDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    setMediaDragOver(false)
    if (busyAction !== null) return
    const files = [...event.dataTransfer.files]
    if (files.length > 0) {
      void uploadFilesToLibrary(files, false)
    }
  }

  const handleBindMedia = (asset: AdminMediaAsset) => {
    if (!selected) return
    void runAction('bind-media', async () => {
      setEditorData((current) => bindMediaToContent(selected.type, current, asset))
      setFeedback({ kind: 'ok', text: '图片已应用到当前表单；仍需保存草稿，发布后才会公开。' })
    })
  }

  const handleCopyMediaURL = (asset: AdminMediaAsset) => {
    void runAction(`copy-media-${asset.id}`, async () => {
      await navigator.clipboard.writeText(asset.publicUrl)
      setFeedback({ kind: 'ok', text: '图片 URL 已复制。' })
    })
  }

  const handleDeleteMedia = (asset: AdminMediaAsset) => {
    if (!window.confirm('删除这张图片？已被内容或历史版本引用时后端会拒绝。')) return
    void runAction(`delete-media-${asset.id}`, async () => {
      await deleteAdminMedia(asset.id, requireCsrf())
      setMediaAssets((current) => current.filter((item) => item.id !== asset.id))
      setFeedback({ kind: 'ok', text: '图片已删除。' })
    })
  }

  const handleCreate = (event: FormEvent) => {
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
      await loadItems(created.id)
      setMobilePane('editor')
      setFeedback({ kind: 'ok', text: '已创建草稿；编辑后需要发布才会公开。' })
    })
  }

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

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div>
          <p className="admin-kicker">Content Admin</p>
          <h1>内容后台</h1>
        </div>
        <div className="admin-topbar__actions">
          <a className="admin-button admin-button--ghost" href="/">返回网站</a>
          <span className="admin-muted admin-topbar__user" title={session.username}>{session.username}</span>
          <button className="admin-button" type="button" onClick={handleLogout} disabled={busyAction !== null}>退出</button>
        </div>
      </header>

      <div className={`admin-layout admin-layout--mobile-${mobilePane}`}>
        <aside className="admin-sidebar">
          <div className="admin-sidebar__tools">
            <input aria-label="搜索内容" placeholder="搜索标题 / slug / 类型" value={query} onChange={(event) => setQuery(event.target.value)} />
            <button className="admin-button admin-button--primary" type="button" onClick={() => setCreateOpen((open) => !open)}>
              {createOpen ? '收起' : '新建'}
            </button>
          </div>

          {createOpen && (
            <form className="admin-create" onSubmit={handleCreate}>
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
                      if (item.id !== selectedId && editorDirty && !window.confirm('当前编辑还没有保存，切换后会丢弃这些输入。确认切换吗？')) return
                      selectItem(item)
                      setMobilePane('editor')
                    }}
                  >
                    <span>{itemTitle(item)}</span>
                    <small>{TYPE_LABELS[item.type] ?? item.type} · {statusLabel(item.status)}{item.draftData ? ' · 有草稿' : ''}</small>
                  </button>
                ))}
              </section>
            ))}
            {filteredItems.length === 0 && <p className="admin-muted">没有匹配的内容。</p>}
          </nav>
        </aside>

        <main className="admin-editor">
          {selected ? (
            <>
              <div className="admin-editor__head">
                <div>
                  <button
                    type="button"
                    className="admin-button admin-button--ghost admin-mobile-back"
                    onClick={() => setMobilePane('list')}
                  >
                    ← 返回内容列表（{items.length}）
                  </button>
                  <p className="admin-kicker">{typeLabel(selected.channel, selected.type)}</p>
                  <h2>{itemTitle(selected)}</h2>
                  <p className="admin-muted">
                    {statusLabel(selected.status)} · 版本 {selected.version}
                    {selected.draftData ? ' · 有未发布草稿' : ''}
                    {selected.publishedAt ? ` · 发布于 ${formatTime(selected.publishedAt)}` : ''}
                  </p>
                </div>
                <div className="admin-actions">
                  <button className="admin-button" type="button" onClick={handleSaveDraft} disabled={busyAction !== null}>{busyAction === 'save' ? '保存中…' : '保存草稿'}</button>
                  <button className="admin-button admin-button--primary" type="button" onClick={handlePublish} disabled={busyAction !== null || (selected.status === 'published' && !selected.draftData)}>发布</button>
                  <button className="admin-button" type="button" onClick={handleUnpublish} disabled={busyAction !== null || selected.status !== 'published'}>下架</button>
                  <button className="admin-button admin-button--danger" type="button" onClick={handleDelete} disabled={busyAction !== null || selected.status === 'published'}>删除</button>
                </div>
              </div>

              {feedback && <p className={`admin-alert ${feedback.kind === 'error' ? 'admin-alert--error' : 'admin-alert--ok'}`}>{feedback.text}</p>}

              <div className="admin-fields">
                <label>
                  页面标识（slug）
                  <input value={slug} onChange={(event) => setSlug(event.target.value)} disabled={busyAction !== null} />
                </label>
                <label>
                  排序
                  <input value={sortOrder} inputMode="numeric" onChange={(event) => setSortOrder(event.target.value)} disabled={busyAction !== null} />
                </label>
              </div>

              <ContentForm
                channel={selected.channel}
                type={selected.type}
                data={editorData}
                disabled={busyAction !== null}
                uploading={busyAction === 'upload-media'}
                onChange={setEditorData}
                onUploadAndBind={(file) => uploadFilesToLibrary([file], true)}
                onInvalidFile={(text) => setFeedback({ kind: 'error', text })}
              />

              <section
                className={`admin-media ${mediaDragOver ? 'admin-media--drag-over' : ''}`}
                onDragOver={handleMediaZoneDragOver}
                onDragEnter={handleMediaZoneDragOver}
                onDragLeave={handleMediaZoneDragLeave}
                onDrop={handleMediaZoneDrop}
                aria-label="图片媒体库"
              >
                <div className="admin-media__head">
                  <div>
                    <h3>图片媒体库</h3>
                    <p className="admin-muted">拖拽图片到此区域，或点击选择本地文件上传（支持多选，自动转 WebP）；点「设为当前图片」不会自动提交，记得保存草稿并发布。</p>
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
                            <button className="admin-button admin-button--ghost" type="button" onClick={() => handleBindMedia(asset)} disabled={busyAction !== null || !canBindMediaToType(selected.type)}>设为当前图片</button>
                            <button className="admin-button admin-button--ghost" type="button" onClick={() => handleCopyMediaURL(asset)} disabled={busyAction !== null}>复制 URL</button>
                            <button className="admin-button admin-button--ghost" type="button" onClick={() => handleDeleteMedia(asset)} disabled={busyAction !== null}>删除</button>
                          </span>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                ) : !mediaError && <p className="admin-muted">还没有上传图片，可将图片直接拖到这里或点击右上角上传。</p>}
                {selected && !canBindMediaToType(selected.type) && <p className="admin-muted">当前类型没有图片字段；生活切片和项目档案可以直接设为当前图片。</p>}
              </section>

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
            </>
          ) : (
            <section className="admin-empty">
              <h2>暂无内容</h2>
              <p className="admin-muted">先新建一条草稿，或检查数据库 seed 是否已经导入。</p>
            </section>
          )}
        </main>
      </div>
    </div>
  )
}
