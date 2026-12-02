import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// 思源宋体只引两个字重：900 给大标题，600 给小标题；按 unicode-range 分片按需下载
import '@fontsource/noto-serif-sc/600.css'
import '@fontsource/noto-serif-sc/900.css'
import './index.css'
import App from './App.tsx'
import ErrorBoundary from './components/ErrorBoundary.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
