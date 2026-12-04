import { lazy, Suspense } from 'react'
import App from './App.tsx'
import { SiteContentProvider } from './components/SiteContentProvider.tsx'

const AdminApp = lazy(() => import('./admin/AdminApp'))
const isAdminMode = new URLSearchParams(window.location.search).get('admin') === '1'

/** 根据 query 选择访客站点或内容后台；后台按需分包，不进入普通访客首屏加载路径。 */
export default function Root() {
  if (isAdminMode) {
    return (
      <Suspense fallback={null}>
        <AdminApp />
      </Suspense>
    )
  }
  return (
    <SiteContentProvider>
      <App />
    </SiteContentProvider>
  )
}
