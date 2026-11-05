import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import { ApiError } from './api/client'
import { ErrorBoundary } from './components/error-boundary'
import { AppLayout } from './components/layout/app-layout'
import { ToastProvider } from './components/ui/toast'
import CategoryPage from './pages/category'
import './index.css'
import Dashboard from './pages/dashboard'
import DevUi from './pages/dev-ui'
import Export from './pages/export'
import NotFound from './pages/not-found'
import SettingsPage from './pages/settings'
import Problems from './pages/problems'
import QueuePage from './pages/queue'

// local API: retry once for a hiccup, never for a 4xx (the answer won't change)
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failures, error) => failures < 1 && !(error instanceof ApiError && error.status < 500),
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<AppLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="queue" element={<QueuePage />} />
                <Route path="problems" element={<Problems />} />
                <Route path="categories/:slug" element={<CategoryPage />} />
                <Route path="export" element={<Export />} />
                <Route path="settings" element={<SettingsPage />} />
                {import.meta.env.DEV && <Route path="dev/ui" element={<DevUi />} />}
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
)
