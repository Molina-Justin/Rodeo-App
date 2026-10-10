import { useQuery } from '@tanstack/react-query'
import { api } from './api/client'

export default function App() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => api<{ status: string }>('/health'),
  })

  return (
    <main className="p-8">
      <h1 className="text-page-title">Rodeo</h1>
      <p className="mt-1 text-caption text-ink-subtle">
        {health.isPending && 'Connecting to the API…'}
        {health.isError && `Can't reach the API: ${health.error.message}. Run make dev-backend.`}
        {health.isSuccess && 'API connected'}
      </p>
    </main>
  )
}
