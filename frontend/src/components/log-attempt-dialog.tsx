import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { type KeyboardEvent, useState } from 'react'
import { useCurrentAttempt, useStartAttempt } from '../api/attempts'
import { api, type Schemas } from '../api/client'
import { useChrome } from './layout/chrome-context'
import { RecordToggle } from './record-toggle'
import { Dialog, DialogContent, DialogTitle } from './ui/dialog'
import { DifficultyTag } from './ui/difficulty-tag'
import { Input } from './ui/input'
import { cn } from '../lib/utils'

type Problem = Schemas['ProblemOut']

/** Find a problem and start an attempt on it: opens LeetCode and the timer. */
export function LogAttemptDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [search, setSearch] = useState('')
  const [active, setActive] = useState(0)
  const startAttempt = useStartAttempt()
  const { openAttempt } = useChrome()
  const running = useCurrentAttempt().data
  const q = search.trim()
  // with nothing typed, offer what was practised last
  const query = q
    ? `q=${encodeURIComponent(q)}&limit=8`
    : 'attempted=true&sort=last_attempted&order=desc&limit=8'
  const results = useQuery({
    queryKey: ['problems', 'pick', query],
    queryFn: () => api<Schemas['ProblemPage']>(`/problems?${query}`),
    placeholderData: keepPreviousData,
    enabled: open,
  })
  const items = results.data?.items ?? []
  const current = Math.min(active, Math.max(0, items.length - 1))

  function close(next: boolean) {
    onOpenChange(next)
    if (!next) {
      setSearch('')
      setActive(0)
    }
  }

  function pick(problem: Problem) {
    close(false)
    startAttempt.start(problem)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((current + step + items.length) % Math.max(1, items.length))
    } else if (event.key === 'Enter' && items[current]) {
      event.preventDefault()
      pick(items[current])
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        className="top-[15vh] max-w-xl translate-y-0 gap-0 overflow-hidden p-0"
      >
        <DialogTitle className="sr-only">Log attempt</DialogTitle>
        <div className="border-b border-hairline p-2">
          <Input
            autoFocus
            role="combobox"
            aria-expanded
            aria-controls="pick-results"
            aria-activedescendant={items[current] ? `pick-${items[current].id}` : undefined}
            aria-label="Find a problem"
            placeholder="Find a problem by name or number"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
            // the palette is the focus; a ring around its only field adds nothing
            className="border-transparent bg-transparent hover:border-transparent focus-visible:outline-none"
          />
        </div>

        {/* only one attempt runs at a time, so say which before they pick */}
        {running && (
          <div className="flex items-center justify-between gap-4 border-b border-hairline px-4 py-2.5 text-caption text-ink-subtle">
            <span>
              <span className="text-ink">{running.problem.title}</span> is still running. Finish or discard it to start another.
            </span>
            <button
              type="button"
              onClick={() => {
                close(false)
                openAttempt()
              }}
              className="shrink-0 text-primary-hover hover:underline"
            >
              Finish attempt
            </button>
          </div>
        )}
        <div className="p-2">
          {!q && items.length > 0 && <p className="px-2 pt-1 pb-2 text-caption text-ink-subtle">Recent</p>}
          {items.length > 0 ? (
            <div id="pick-results" role="listbox" aria-label="Problems" className={cn(results.isPlaceholderData && 'opacity-60')}>
              {items.map((problem, i) => (
                <div
                  key={problem.id}
                  id={`pick-${problem.id}`}
                  role="option"
                  aria-selected={i === current}
                  onMouseMove={() => setActive(i)}
                  onClick={() => pick(problem)}
                  className={cn(
                    'flex h-9 cursor-pointer items-center gap-3 rounded-md px-2 max-md:h-11',
                    i === current && 'bg-surface-4 light:bg-surface-2',
                  )}
                >
                  <span className="w-10 shrink-0 text-caption text-ink-subtle tabular-nums">{problem.leetcode_id ?? '—'}</span>
                  <span className="min-w-0 flex-1 truncate text-body text-ink">{problem.title}</span>
                  <DifficultyTag difficulty={problem.difficulty} />
                </div>
              ))}
            </div>
          ) : (
            <p className="px-2 py-3 text-body text-ink-subtle">
              {q && results.isFetched ? `No problem matches “${q}”.` : 'Type a problem name or number to start an attempt on it.'}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-hairline px-2 py-2">
          <RecordToggle />
          <span className="pr-2 text-caption text-ink-subtle max-md:hidden">Enter opens LeetCode and starts the timer</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
