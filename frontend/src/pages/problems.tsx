import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api, type Schemas } from '../api/client'
import { Page } from '../components/layout/page'
import { Button } from '../components/ui/button'
import { DifficultyTag } from '../components/ui/difficulty-tag'
import { EmptyState } from '../components/ui/empty-state'
import { Input } from '../components/ui/field'
import { Segmented } from '../components/ui/segmented'
import { Select } from '../components/ui/select'
import { Table, Td, Th, Tr } from '../components/ui/table'
import { useToast } from '../components/ui/use-toast'

const PAGE_SIZE = 50
const FILTERS = ['q', 'category', 'difficulty', 'status'] as const

const difficulties = [
  { value: 'all', label: 'All' },
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
]
const statuses = [
  { value: 'all', label: 'All problems' },
  { value: 'attempted', label: 'Attempted' },
  { value: 'unattempted', label: 'Not attempted' },
]

function problemsQuery(params: URLSearchParams, page: number) {
  const query = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String((page - 1) * PAGE_SIZE) })
  for (const key of ['q', 'category', 'difficulty'] as const) {
    const value = params.get(key)
    if (value) query.set(key, value)
  }
  const status = params.get('status')
  if (status) query.set('attempted', String(status === 'attempted'))
  return query.toString()
}

export default function Problems() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const hasFilters = FILTERS.some((key) => params.get(key))
  const toast = useToast()
  const queryClient = useQueryClient()

  const update = (key: string, value: string | null) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value && value !== 'all') next.set(key, value)
        else next.delete(key)
        if (key !== 'page') next.delete('page')
        return next
      },
      { replace: true },
    )

  // search box updates the URL after a short pause so typing stays smooth
  const [search, setSearch] = useState(params.get('q') ?? '')
  useEffect(() => {
    const timeout = setTimeout(() => {
      if (search.trim() !== (params.get('q') ?? '')) update('q', search.trim() || null)
    }, 200)
    return () => clearTimeout(timeout)
  })

  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<Schemas['CategoryRef'][]>('/categories'),
    staleTime: Infinity,
  })
  const queryString = problemsQuery(params, page)
  const problems = useQuery({
    queryKey: ['problems', queryString],
    queryFn: () => api<Schemas['ProblemPage']>(`/problems?${queryString}`),
    placeholderData: keepPreviousData,
  })

  const sync = useMutation({
    mutationFn: () => api<{ synced: number }>('/problems/sync', { method: 'POST' }),
    onSuccess: ({ synced }) => {
      toast(`Synced ${synced.toLocaleString()} problems`)
      queryClient.invalidateQueries({ queryKey: ['problems'] })
    },
  })

  const catalogEmpty = problems.data?.total === 0 && !hasFilters
  const total = problems.data?.total ?? 0
  const first = (page - 1) * PAGE_SIZE + 1
  const last = Math.min(page * PAGE_SIZE, total)

  return (
    <Page
      title="Problems"
      actions={
        !catalogEmpty && (
          <>
            {sync.isPending && <span className="text-caption text-ink-subtle max-md:hidden">Syncing, about 20 seconds…</span>}
            {sync.isError && <span className="text-caption text-hard max-md:hidden">Sync failed: {sync.error.message}</span>}
            <Button onClick={() => sync.mutate()} disabled={sync.isPending}>
              {sync.isPending ? 'Syncing…' : 'Sync from LeetCode'}
            </Button>
          </>
        )
      }
    >
      {catalogEmpty ? (
        <EmptyState
          message={
            sync.isError
              ? `Sync failed: ${sync.error.message}`
              : 'No problems yet. Sync from LeetCode to load the full catalog, about 20 seconds.'
          }
          action={
            <Button variant="primary" onClick={() => sync.mutate()} disabled={sync.isPending}>
              {sync.isPending ? 'Syncing…' : 'Sync problems'}
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2 md:flex md:flex-wrap">
            <Input
              type="search"
              aria-label="Search problems"
              placeholder="Search by title or number"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="col-span-2 md:w-64"
            />
            <Select
              aria-label="Category"
              options={[{ value: 'all', label: 'All categories' }, ...(categories.data ?? []).map((c) => ({ value: c.slug, label: c.name }))]}
              value={params.get('category') ?? 'all'}
              onValueChange={(value) => update('category', value)}
              className="md:w-60"
            />
            <Select
              aria-label="Status"
              options={statuses}
              value={params.get('status') ?? 'all'}
              onValueChange={(value) => update('status', value)}
              className="md:w-40"
            />
            <Segmented
              aria-label="Difficulty"
              options={difficulties}
              value={params.get('difficulty') ?? 'all'}
              onValueChange={(value) => update('difficulty', value)}
              className="col-span-2 md:w-72"
            />
          </div>

          {problems.isError ? (
            <EmptyState
              message={`Couldn't load problems: ${problems.error.message}. Make sure the backend is running.`}
              action={<Button onClick={() => problems.refetch()}>Try again</Button>}
            />
          ) : problems.data?.total === 0 ? (
            <EmptyState
              message="No problems match these filters."
              action={
                <Button
                  onClick={() => {
                    setSearch('')
                    setParams({}, { replace: true })
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <>
              <Table className={problems.isPlaceholderData ? 'opacity-60' : undefined}>
                <thead>
                  <tr>
                    <Th className="w-16 max-md:w-12">#</Th>
                    <Th>Title</Th>
                    <Th className="w-28 max-md:w-auto">Difficulty</Th>
                    <Th className="w-56 max-lg:hidden">Categories</Th>
                    <Th className="w-28 text-right max-md:hidden">Acceptance</Th>
                    <Th className="w-24 text-right max-md:hidden">Attempts</Th>
                    <Th className="w-20 text-right">Best</Th>
                  </tr>
                </thead>
                <tbody>
                  {problems.data
                    ? problems.data.items.map((problem) => <ProblemRow key={problem.id} problem={problem} />)
                    : Array.from({ length: 10 }, (_, i) => <SkeletonRow key={i} />)}
                </tbody>
              </Table>

              {total > PAGE_SIZE && (
                <div className="mt-4 flex items-center justify-between gap-4">
                  <span className="text-caption text-ink-subtle">
                    {first.toLocaleString()}–{last.toLocaleString()} of {total.toLocaleString()}
                  </span>
                  <div className="flex gap-2">
                    <Button disabled={page <= 1} onClick={() => update('page', String(page - 1))}>
                      Previous
                    </Button>
                    <Button disabled={last >= total} onClick={() => update('page', String(page + 1))}>
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </Page>
  )
}

function ProblemRow({ problem }: { problem: Schemas['ProblemOut'] }) {
  const categories = problem.categories.map((c) => c.name).join(', ')
  return (
    <Tr interactive>
      <Td className="text-ink-subtle">{problem.leetcode_id ?? '—'}</Td>
      <Td>
        <Link to={`/problems/${problem.id}`} className="text-ink after:absolute after:inset-0">
          {problem.title}
        </Link>
        {problem.paid_only && <span className="ml-2 text-caption text-ink-tertiary">Premium</span>}
      </Td>
      <Td>
        <DifficultyTag difficulty={problem.difficulty} />
      </Td>
      <Td className="max-w-56 truncate text-ink-subtle max-lg:hidden" title={categories}>
        {categories || '—'}
      </Td>
      <Td className="text-right text-ink-subtle max-md:hidden">
        {problem.ac_rate == null ? '—' : `${problem.ac_rate.toFixed(1)}%`}
      </Td>
      <Td className="text-right text-ink-muted max-md:hidden">{problem.attempt_count || '—'}</Td>
      <Td className="text-right text-ink-muted">{problem.best_score ?? '—'}</Td>
    </Tr>
  )
}

function SkeletonRow() {
  const bar = (width: string) => <span className={`block h-2.5 rounded-xs bg-surface-2 ${width}`} />
  return (
    <tr aria-hidden>
      <Td>{bar('w-6')}</Td>
      <Td>{bar('w-3/4 max-w-48')}</Td>
      <Td>{bar('w-14')}</Td>
      <Td className="max-lg:hidden">{bar('w-32')}</Td>
      <Td className="max-md:hidden">{bar('ml-auto w-10')}</Td>
      <Td className="max-md:hidden">{bar('ml-auto w-4')}</Td>
      <Td>{bar('ml-auto w-6')}</Td>
    </tr>
  )
}
