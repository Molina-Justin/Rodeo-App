import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { api, type Schemas } from '../api/client'
import { CopyForLlm } from '../components/copy-for-llm'
import { Page } from '../components/layout/page'
import { Button } from '../components/ui/button'
import { DatePicker } from '../components/ui/date-picker'
import { EmptyState } from '../components/ui/empty-state'
import { FilterIcon } from '../components/ui/icons'
import { MenuButton } from '../components/ui/menu-button'
import { Panel } from '../components/ui/panel'

const KEYS = ['category', 'since', 'until']

const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value]

export default function Export() {
  const [params, setParams] = useSearchParams()
  const selected = params.getAll('category')
  const since = params.get('since') ?? ''
  const until = params.get('until') ?? ''
  const backwards = !!since && !!until && since > until
  const query = new URLSearchParams([...params].filter(([key]) => KEYS.includes(key))).toString()

  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<Schemas['CategoryRef'][]>('/categories'),
  })
  const preview = useQuery({
    queryKey: ['export', query],
    queryFn: () => api<Schemas['ExportOut']>(`/export?${query}`),
    placeholderData: keepPreviousData,
    enabled: !backwards,
  })

  // start from the live URL: `params` lags while the router's transition renders, so quick clicks would drop changes
  function update(key: string, change: (values: string[]) => string[]) {
    const next = new URLSearchParams(window.location.search)
    const values = change(next.getAll(key))
    next.delete(key)
    for (const value of values) next.append(key, value)
    setParams(next, { replace: true })
  }
  const filtered = KEYS.some((key) => params.get(key))
  const markdown = preview.data?.markdown ?? ''

  return (
    <Page title="Export">
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-48 max-md:w-full">
          <MenuButton
            icon={<FilterIcon />}
            label="Categories"
            align="start"
            count={selected.length}
            badge={selected.length ? undefined : 'All'}
            sections={[
              {
                options: (categories.data ?? []).map((c) => ({ value: c.slug, label: c.name })),
                selected,
                onSelect: (slug) => update('category', (values) => toggle(values, slug)),
                multiple: true,
              },
            ]}
            onClear={selected.length ? () => update('category', () => []) : undefined}
          />
        </div>
        <div className="flex items-center gap-2 max-md:w-full">
          <div className="w-40 max-md:flex-1">
            <DatePicker aria-label="From" placeholder="Start date" value={since} onChange={(day) => update('since', () => (day ? [day] : []))} />
          </div>
          <span className="text-caption text-ink-subtle">to</span>
          <div className="w-40 max-md:flex-1">
            <DatePicker
              aria-label="To"
              placeholder="End date"
              aria-invalid={backwards || undefined}
              value={until}
              onChange={(day) => update('until', () => (day ? [day] : []))}
            />
          </div>
        </div>
      </div>

      <div className="mt-6">
        {backwards ? (
          <p className="text-caption text-hard">The end date is before the start date. Pick a later one.</p>
        ) : preview.isError ? (
          <EmptyState
            message={`Couldn't load the export: ${preview.error.message}`}
            action={<Button onClick={() => preview.refetch()}>Try again</Button>}
          />
        ) : preview.data?.attempts === 0 ? (
          <EmptyState
            message={filtered ? 'No attempts match. Widen the dates or pick other categories.' : 'Log an attempt and it can be exported here.'}
            action={
              filtered ? (
                <Button onClick={() => setParams({}, { replace: true })}>Clear filters</Button>
              ) : (
                <Button asChild>
                  <Link to="/problems">Browse problems</Link>
                </Button>
              )
            }
          />
        ) : (
          preview.data && (
            <div className={preview.isPlaceholderData ? 'opacity-60' : undefined}>
              {/* the copy sits on the preview it copies */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                <p className="text-caption text-ink-subtle tabular-nums">
                  {preview.data.attempts.toLocaleString()} {preview.data.attempts === 1 ? 'attempt' : 'attempts'},{' '}
                  {markdown.length.toLocaleString()} characters, about {Math.ceil(markdown.length / 4).toLocaleString()} tokens
                </p>
                <CopyForLlm query={query} loaded={preview.isPlaceholderData ? undefined : preview.data} variant="primary" className="max-sm:w-full" />
              </div>
              <Panel>
                <pre className="max-h-[60vh] overflow-auto font-mono text-mono break-words whitespace-pre-wrap text-ink-muted">
                  {markdown}
                </pre>
              </Panel>
            </div>
          )
        )}
      </div>
    </Page>
  )
}
