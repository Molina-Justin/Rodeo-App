import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useStartAttempt } from '../api/attempts'
import { api, type Schemas } from '../api/client'
import { Page } from '../components/layout/page'
import { Button } from '../components/ui/button'
import { DifficultyDot, DifficultyTag } from '../components/ui/difficulty-tag'
import { EmptyState } from '../components/ui/empty-state'
import { Input } from '../components/ui/input'
import { ArrowDownIcon, ArrowUpIcon, ColumnsIcon, FilterIcon, SortIcon } from '../components/ui/icons'
import { MenuButton, type MenuOption, type MenuSection } from '../components/ui/menu-button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { useToast } from '../components/ui/use-toast'
import { cn } from '../lib/utils'
import { useShortcut } from '../lib/shortcut'
import { readStorage, writeStorage } from '../lib/storage'

const PAGE_SIZE = 50
const MENU_FILTERS = ['category', 'difficulty', 'status']
const FILTERS = ['q', ...MENU_FILTERS]
const HIDDEN_COLUMNS = 'rodeo.hiddenColumns'

const difficulties = [
  { value: 'easy', label: 'Easy', icon: <DifficultyDot difficulty="easy" /> },
  { value: 'medium', label: 'Medium', icon: <DifficultyDot difficulty="medium" /> },
  { value: 'hard', label: 'Hard', icon: <DifficultyDot difficulty="hard" /> },
]
const statuses = [
  { value: 'attempted', label: 'Attempted' },
  { value: 'unattempted', label: 'Not attempted' },
]
const sorts = [
  { value: 'number', label: 'Number' },
  { value: 'title', label: 'Title' },
  { value: 'difficulty', label: 'Difficulty' },
  { value: 'acceptance', label: 'Acceptance' },
  { value: 'attempts', label: 'Attempts' },
  { value: 'best_score', label: 'Best score' },
  { value: 'last_attempted', label: 'Last attempted' },
]
const orders = [
  { value: 'asc', label: 'Ascending', icon: <ArrowUpIcon /> },
  { value: 'desc', label: 'Descending', icon: <ArrowDownIcon /> },
]

type Problem = Schemas['ProblemOut']
type Column = {
  key: string
  label: string
  header?: string
  /** on both th and td: width, alignment, responsive hiding */
  className?: string
  cellClassName?: string
  bar: string
  cell: (problem: Problem) => ReactNode
}

const columns: Column[] = [
  {
    key: 'number',
    label: 'Number',
    header: '#',
    className: 'w-16 max-md:w-12',
    cellClassName: 'text-ink-subtle',
    bar: 'w-6',
    cell: (p) => p.leetcode_id,
  },
  {
    key: 'title',
    label: 'Title',
    // one line from md up keeps every row the same height; phones wrap instead
    className: 'md:w-full md:max-w-0 md:truncate',
    bar: 'w-3/4 max-w-48',
    cell: (p) => (
      <>
        <Link to={`/problems/${p.id}`} className="text-ink after:absolute after:inset-0">
          {p.title}
        </Link>
        {p.paid_only && <span className="ml-2 text-caption text-ink-tertiary">Premium</span>}
      </>
    ),
  },
  {
    key: 'difficulty',
    label: 'Difficulty',
    className: 'w-28 max-md:w-auto',
    bar: 'w-14',
    cell: (p) => <DifficultyTag difficulty={p.difficulty} />,
  },
  {
    key: 'categories',
    label: 'Categories',
    className: 'w-56 max-w-56 truncate max-lg:hidden',
    cellClassName: 'text-ink-subtle',
    bar: 'w-32',
    cell: (p) => {
      const [first, ...rest] = p.categories.map((c) => c.name)
      return (
        first && (
          <span title={[first, ...rest].join(', ')}>
            {first}
            {rest.length > 0 && <span className="text-ink-tertiary"> +{rest.length}</span>}
          </span>
        )
      )
    },
  },
  {
    key: 'acceptance',
    label: 'Acceptance',
    className: 'w-28 text-right max-lg:hidden',
    cellClassName: 'text-ink-subtle',
    bar: 'ml-auto w-10',
    cell: (p) => p.ac_rate != null && `${p.ac_rate.toFixed(1)}%`,
  },
  {
    key: 'attempts',
    label: 'Attempts',
    className: 'w-24 text-right max-md:hidden',
    cellClassName: 'text-ink-muted',
    bar: 'ml-auto w-4',
    cell: (p) => p.attempt_count || null,
  },
  {
    key: 'best',
    label: 'Best score',
    header: 'Best',
    className: 'w-20 text-right',
    cellClassName: 'text-ink-muted',
    bar: 'ml-auto w-6',
    cell: (p) => p.best_score,
  },
]

const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value]

function problemsQuery(params: URLSearchParams, page: number) {
  const query = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String((page - 1) * PAGE_SIZE) })
  for (const key of ['q', 'category', 'difficulty', 'sort', 'order'] as const) {
    for (const value of params.getAll(key)) query.append(key, value)
  }
  // both statuses checked means no status filter
  const status = params.getAll('status')
  if (status.length === 1) query.set('attempted', String(status[0] === 'attempted'))
  return query.toString()
}

export default function Problems() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const hasFilters = FILTERS.some((key) => params.get(key))
  const toast = useToast()
  const queryClient = useQueryClient()
  const startAttempt = useStartAttempt()

  // start from the live URL: `params` lags while the router's transition renders, so quick clicks would drop changes
  const editParams = (edit: (next: URLSearchParams) => void) => {
    const next = new URLSearchParams(window.location.search)
    next.delete('page')
    edit(next)
    setParams(next, { replace: true })
  }
  const update = (key: string, value: string | null) =>
    editParams((next) => {
      if (value) next.set(key, value)
      else next.delete(key)
    })
  const clearParams = (keys: string[]) => editParams((next) => keys.forEach((key) => next.delete(key)))
  const filterSection = (key: string, label: string, options: MenuOption[]): MenuSection => ({
    label,
    options,
    multiple: true,
    selected: params.getAll(key),
    onSelect: (value) =>
      editParams((next) => {
        const values = toggle(next.getAll(key), value)
        next.delete(key)
        for (const v of values) next.append(key, v)
      }),
  })
  const filterCount = MENU_FILTERS.reduce((n, key) => n + params.getAll(key).length, 0)
  const sort = params.get('sort') ?? 'number'
  const order = params.get('order') ?? 'asc'

  const [hidden, setHidden] = useState(() => readStorage(HIDDEN_COLUMNS)?.split(',') ?? [])
  const toggleColumn = (key: string) => {
    const next = toggle(hidden, key)
    setHidden(next)
    writeStorage(HIDDEN_COLUMNS, next.join(',') || null)
  }
  const shown = columns.filter((c) => !hidden.includes(c.key))

  // search box updates the URL after a short pause so typing stays smooth
  const [search, setSearch] = useState(params.get('q') ?? '')
  const searchRef = useRef<HTMLInputElement>(null)
  useShortcut('/', () => searchRef.current?.focus())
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
          {/* below lg: search on its own row, dropdowns share the next one evenly */}
          <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:justify-between">
            <Input
              ref={searchRef}
              type="search"
              aria-label="Search problems"
              aria-keyshortcuts="/"
              title="Search (/)"
              placeholder="Search by title or number"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="lg:w-64"
            />
            <div className="grid grid-cols-3 gap-2 lg:flex">
              <MenuButton
                icon={<FilterIcon />}
                label="Filter"
                count={filterCount}
                sections={[
                  filterSection('difficulty', 'Difficulty', difficulties),
                  filterSection('status', 'Status', statuses),
                  filterSection('category', 'Category', (categories.data ?? []).map((c) => ({ value: c.slug, label: c.name }))),
                ]}
                onClear={filterCount ? () => clearParams(MENU_FILTERS) : undefined}
                className="lg:w-auto"
              />
              <MenuButton
                icon={<SortIcon />}
                label="Sort"
                badge={
                  (params.has('sort') || params.has('order')) && (
                    <>
                      {/* field name only where the button has room; the arrow always shows */}
                      <span className="max-lg:hidden">{sorts.find((s) => s.value === sort)?.label} </span>
                      {order === 'desc' ? '↓' : '↑'}
                    </>
                  )
                }
                sections={[
                  { options: sorts, selected: [sort], onSelect: (value) => update('sort', value === 'number' ? null : value) },
                  { options: orders, selected: [order], onSelect: (value) => update('order', value === 'asc' ? null : value) },
                ]}
                className="lg:w-auto"
              />
              <MenuButton
                icon={<ColumnsIcon />}
                label="Columns"
                sections={[
                  {
                    options: columns.filter((c) => c.key !== 'title').map((c) => ({ value: c.key, label: c.label })),
                    selected: shown.map((c) => c.key),
                    onSelect: toggleColumn,
                    multiple: true,
                  },
                ]}
                className="lg:w-auto"
              />
            </div>
          </div>

          {problems.isError ? (
            <EmptyState
              message={`Couldn't load problems: ${problems.error.message}`}
              action={<Button onClick={() => problems.refetch()}>Try again</Button>}
            />
          ) : problems.data?.total === 0 ? (
            <EmptyState
              message="No problems match these filters."
              action={
                <Button
                  onClick={() => {
                    setSearch('')
                    clearParams(FILTERS)
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <>
              <Table className={problems.isPlaceholderData ? 'opacity-60' : undefined}>
                <TableHeader>
                  <TableRow>
                    {shown.map((column) => (
                      <TableHead key={column.key} className={column.className}>
                        {column.header ?? column.label}
                      </TableHead>
                    ))}
                    <TableHead className="w-24 max-md:hidden">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {problems.data
                    ? problems.data.items.map((problem) => (
                        <ProblemRow
                          key={problem.id}
                          problem={problem}
                          columns={shown}
                          onStart={() => startAttempt.start(problem)}
                          starting={startAttempt.isPending}
                        />
                      ))
                    : Array.from({ length: 10 }, (_, i) => <SkeletonRow key={i} columns={shown} />)}
                </TableBody>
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

function ProblemRow({
  problem,
  columns,
  onStart,
  starting,
}: {
  problem: Problem
  columns: Column[]
  onStart: () => void
  starting: boolean
}) {
  return (
    <TableRow interactive className="group">
      {columns.map((column) => (
        <TableCell key={column.key} className={cn(column.className, column.cellClassName)}>
          {column.cell(problem)}
        </TableCell>
      ))}
      <TableCell className="text-right max-md:hidden">
        {/* z-10 lifts the button above the row's stretched link */}
        <Button
          variant="ghost"
          onClick={onStart}
          disabled={starting}
          className="relative z-10 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
        >
          Start
        </Button>
      </TableCell>
    </TableRow>
  )
}

function SkeletonRow({ columns }: { columns: Column[] }) {
  return (
    <TableRow aria-hidden>
      {columns.map((column) => (
        <TableCell key={column.key} className={column.className}>
          <span className={`block h-2.5 rounded-xs bg-surface-2 ${column.bar}`} />
        </TableCell>
      ))}
      <TableCell className="max-md:hidden" />
    </TableRow>
  )
}
