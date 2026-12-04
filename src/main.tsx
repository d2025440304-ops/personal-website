import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import ErrorBoundary from './components/ErrorBoundary.tsx'
import { SiteContentProvider } from './components/SiteContentProvider.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <SiteContentProvider>
        <App />
      </SiteContentProvider>
    </ErrorBoundary>
  </StrictMode>,
)
