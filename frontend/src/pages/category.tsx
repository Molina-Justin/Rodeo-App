import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { api, type Schemas } from '../api/client'
import { useStartAttempt } from '../api/attempts'
import { useStats } from '../api/stats'
import { CopyForLlm } from '../components/copy-for-llm'
import { GlowChart } from '../components/glow-chart'
import { Page } from '../components/layout/page'
import { Metric, Trend } from '../components/metric'
import { ProblemRow } from '../components/problem-row'
import { RatingBadge } from '../components/topic-map'
import { Button } from '../components/ui/button'
import { DifficultyBars, DifficultyTag } from '../components/ui/difficulty-tag'
import { SolveStatus } from '../components/ui/solve-status'
import { EmptyState } from '../components/ui/empty-state'
import { Node } from '../components/ui/node'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { ProblemContextMenu, ProblemMenuButton } from '../components/problem-actions'
import { ProblemLink } from '../components/problem-sheet'
import { DIFFICULTIES, DIFFICULTY_LABEL } from '../lib/difficulty'
import { RATINGS, SCORE_TICKS } from '../lib/rating'
import { formatDate, formatDay } from '../lib/time'
import NotFound from './not-found'

type Category = Schemas['CategoryStats']
type Problems = UseQueryResult<Schemas['ProblemPage']>

// the same windows as the dashboard: change over 8 weeks, the chart over 26
const CHANGE_WEEKS = 8
const HISTORY_WEEKS = 26
const READY = SCORE_TICKS.at(-2)!

function useProblems(slug: string, kind: string, query: string, enabled: boolean): Problems {
  return useQuery({
    queryKey: ['problems', 'category', slug, kind],
    queryFn: () => api<Schemas['ProblemPage']>(`/problems?category=${encodeURIComponent(slug)}&${query}`),
    enabled,
  })
}

export default function CategoryPage() {
  const { slug = '' } = useParams()
  const stats = useStats()
  const category = stats.data?.categories.find((c) => c.slug === slug)
  const problems = useProblems(slug, 'attempted', 'attempted=true&sort=last_attempted&order=desc&limit=500', !!category)
  const due = useProblems(slug, 'due', 'due=true&limit=5', !!category)

  if (stats.isError)
    return (
      <Page title="Category">
        <EmptyState
          message={`Couldn't load this category: ${stats.error.message}`}
          action={<Button onClick={() => stats.refetch()}>Try again</Button>}
        />
      </Page>
    )
  if (!stats.data) return null
  if (!category) return <NotFound />

  // the chart starts at the topic's first scored week, so a new topic's line spans the card, not its last inch
  const first = Math.max(category.trend.findIndex((v) => v != null), category.trend.length - HISTORY_WEEKS)
  const start = Math.min(first, category.trend.length - 2)
  // a problem counts toward one topic only; name it when it isn't this one
  const scoredIn = (id: number) => {
    const topic = stats.data.topic_of[id]
    return topic && topic !== slug ? stats.data.categories.find((c) => c.slug === topic)?.name : undefined
  }

  return (
    <Page
      title={category.name}
      actions={
        <Button asChild>
          <Link to={`/problems?category=${encodeURIComponent(slug)}`}>Browse problems</Link>
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-5">
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_380px]">
          <Score
            category={category}
            trend={category.trend.slice(start)}
            labels={stats.data.weeks.slice(start).map((w) => formatDay(w.start))}
          />
          {/* the next thing to do: beside the score when there's room, above it when there isn't */}
          <Next category={category} due={due} className="max-xl:order-first" />
        </div>
        <Levers category={category} needs={stats.data.ready_needs} />
        <YourProblems category={category} problems={problems} scoredIn={scoredIn} />
      </div>
    </Page>
  )
}

/** The verdict: score against the Interview-ready line, its rating, and how it moved. */
function Score({ category, trend, labels }: { category: Category; trend: (number | null)[]; labels: string[] }) {
  const now = category.score
  const before = trend.at(-1 - CHANGE_WEEKS) ?? null
  return (
    <Metric
      label="Score"
      order={0}
      port={now == null ? undefined : RATINGS[category.rating].color}
      value={now ?? '—'}
      unit={now == null ? undefined : '/ 100'}
      note={
        <>
          <RatingBadge rating={category.rating} />
          {now != null && before != null && <Trend value={now - before} over={`in ${CHANGE_WEEKS} weeks`} />}
        </>
      }
    >
      {now == null ? (
        // no line yet, but the Interview-ready line stays where the chart would draw it
        <div className="relative mt-4 min-h-28 flex-1">
          <span aria-hidden className="absolute inset-x-0 top-[24%] border-t border-dashed border-ink-tertiary" />
          <span
            aria-hidden
            className="absolute top-[24%] left-5 -translate-y-1/2 rounded-full border border-hairline bg-surface-1 px-2 text-caption text-ink-subtle"
          >
            Interview-ready {READY}
          </span>
          <p className="absolute bottom-5 left-5 text-body text-ink-subtle">No attempts yet. The score shows up after your first.</p>
        </div>
      ) : (
        <GlowChart
          values={trend}
          labels={labels}
          domain={[0, 100]}
          reference={{ value: READY, label: `Interview-ready ${READY}` }}
          label={`${category.name} score over the last ${trend.length} weeks, now ${now}`}
          className="mt-4 min-h-28 flex-1"
        />
      )}
    </Metric>
  )
}

/** What to do here now: reviews due in this topic; what's new is the LLM plan's call, on Up next. */
function Next({ category, due, className }: { category: Category; due: Problems; className?: string }) {
  const startAttempt = useStartAttempt()
  const dueItems = due.data?.items ?? []
  const start = (p: Schemas['ProblemOut'], label: string, title: string) => (
    <Button className="relative" title={title} disabled={startAttempt.isPending} onClick={() => startAttempt.start(p)}>
      {label}
    </Button>
  )

  let body
  if (due.isError) {
    body = (
      <div className="grid justify-items-start gap-3">
        <p className="text-body text-ink-muted">Couldn't load what's next here.</p>
        <Button onClick={() => due.refetch()}>Try again</Button>
      </div>
    )
  } else if (due.isPending) {
    body = null
  } else if (dueItems.length) {
    body = (
      <>
        <p className="text-caption text-ink-subtle tabular-nums">
          <span className="mr-1.5 font-display text-display-sm text-ink">{due.data!.total}</span>due for review
        </p>
        <ul className="mt-4 divide-y divide-hairline">
          {dueItems.map((p) => (
            <ProblemRow
              key={p.id}
              problemId={p.id}
              leetcodeId={p.leetcode_id}
              title={p.title}
              outcome={p.best_outcome}
              meta={`${DIFFICULTY_LABEL[p.difficulty]}${p.best_score == null ? '' : ` · best ${p.best_score}`}`}
              action={start(p, 'Redo', 'Solve it again from memory (opens LeetCode)')}
            />
          ))}
        </ul>
      </>
    )
  } else {
    body = (
      <div className="grid justify-items-start gap-3">
        <p className="max-w-[36ch] text-body text-ink-muted">Nothing due here. Problems you don't solve cleanly come back here.</p>
        <Button asChild>
          <Link to={`/problems?category=${encodeURIComponent(category.slug)}`}>Browse problems</Link>
        </Button>
      </div>
    )
  }

  return (
    <Node title={`Next in ${category.name}`} live order={1} className={className} bodyClassName="min-h-48 p-5">
      {body}
    </Node>
  )
}

/** What Interview-ready asks for, as the three levers of the score; met ones go green. Together they're the whole rule. */
function Levers({ category, needs }: { category: Category; needs: Schemas['ReadyNeeds'] }) {
  const levers = [
    {
      label: 'Coverage',
      value: Math.min(category.points, category.target),
      target: category.target,
      done: category.points >= category.target,
      note: "Points from problems you've solved: medium 2, hard 3, easies up to a quarter",
      extra: (
        <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-caption text-ink-subtle">
          {DIFFICULTIES.filter((d) => category.counts[d].total > 0).map((d) => (
            <div key={d} className="inline-flex items-center gap-1.5">
              <dt className="inline-flex items-center gap-1.5">
                <DifficultyBars difficulty={d} />
                {DIFFICULTY_LABEL[d]}
              </dt>
              <dd className="text-ink tabular-nums">
                {category.counts[d].solved}
                <span className="text-ink-tertiary"> / {category.counts[d].total}</span>
              </dd>
            </div>
          ))}
        </dl>
      ),
    },
    {
      label: 'Quality',
      value: category.quality,
      target: needs.quality,
      done: (category.quality ?? 0) >= needs.quality,
      // quality reads as a share: about how many new problems here you'd solve on your own, in time
      note: "About the share of new problems here you'd solve on your own, in time",
    },
    {
      label: 'First tries',
      value: Math.min(category.first_tries, needs.first_tries),
      target: needs.first_tries,
      done: category.first_tries >= needs.first_tries,
      note: 'New mediums or hards solved on your own, in time, on the first try',
    },
  ]
  const done = levers.filter((l) => l.done).length
  return (
    <Node
      title="Interview-ready"
      order={2}
      port={done === levers.length ? 'var(--color-easy)' : RATINGS[category.rating].color}
      aside={`${done} of ${levers.length} done`}
    >
      <ul className="grid gap-x-8 gap-y-6 p-5 md:grid-cols-3">
        {levers.map((l) => (
          <li key={l.label} className="grid content-start gap-2">
            <h3 className="flex items-center gap-2 text-label text-ink-muted">
              <span aria-hidden className={l.done ? 'size-1.5 rounded-full bg-easy' : 'size-1.5 rounded-full bg-medium'} />
              {l.label}
              <span className="sr-only">{l.done ? ', met' : ', not met yet'}</span>
            </h3>
            <p className="font-display text-display-sm text-ink tabular-nums">
              {l.value ?? '—'}
              <span className="ml-1 font-sans text-body tracking-normal text-ink-subtle">/ {l.target}</span>
            </p>
            <span aria-hidden className="h-1.5 rounded-full bg-hairline">
              <span
                className={l.done ? 'block h-full rounded-full bg-easy' : 'block h-full rounded-full bg-medium'}
                style={{ width: `${Math.min(100, ((l.value ?? 0) / l.target) * 100)}%` }}
              />
            </span>
            <p className="text-caption text-ink-subtle">{l.note}</p>
            {l.extra}
          </li>
        ))}
      </ul>
      <p className="border-t border-hairline px-5 py-3 text-caption text-ink-subtle">
        Score is quality × coverage. Until all three are met, it stops at {READY - 1}.
      </p>
    </Node>
  )
}

// a table inside a node: no sticky frame-coloured header, edges padded like the node's label
const HEAD = 'static h-9 bg-transparent'

function YourProblems({
  category,
  problems,
  scoredIn,
}: {
  category: Category
  problems: Problems
  scoredIn: (id: number) => string | undefined
}) {
  return (
    <Node
      title="Your problems"
      order={3}
      aside={!!problems.data?.items.length && <CopyForLlm query={`category=${encodeURIComponent(category.slug)}`} />}
      bodyClassName="overflow-hidden"
    >
      {problems.isError ? (
        <div className="p-5">
          <EmptyState
            message={`Couldn't load your problems: ${problems.error.message}`}
            action={<Button onClick={() => problems.refetch()}>Try again</Button>}
          />
        </div>
      ) : problems.data?.items.length === 0 ? (
        <div className="p-5">
          <EmptyState message={`No attempts in ${category.name} yet. Start one from Next, or browse its problems.`} />
        </div>
      ) : (
        problems.data && (
          <Table className="mt-1 [&_tr>*:first-child]:pl-5 [&_tr>*:last-child]:pr-5">
            <TableHeader>
              <TableRow>
                <TableHead className={`${HEAD} w-8`}>
                  <span className="sr-only">Status</span>
                </TableHead>
                <TableHead className={HEAD}>Title</TableHead>
                <TableHead className={`${HEAD} w-28 max-md:w-auto`}>Difficulty</TableHead>
                <TableHead className={`${HEAD} w-24 text-right max-lg:hidden`}>Attempts</TableHead>
                <TableHead className={`${HEAD} w-20 text-right max-lg:pr-5`}>Best</TableHead>
                <TableHead className={`${HEAD} w-36 text-right max-lg:hidden`}>Last attempt</TableHead>
                <TableHead className={`${HEAD} w-12 max-lg:hidden`}>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="[&>tr:last-child>td]:border-b-0">
              {problems.data.items.map((p) => {
                const elsewhere = scoredIn(p.id)
                return (
                  <ProblemContextMenu key={p.id} problem={p}>
                    <TableRow interactive className="group">
                      <TableCell>{p.best_outcome && <SolveStatus outcome={p.best_outcome} />}</TableCell>
                      <TableCell>
                        {/* the note wraps whole, under the title when it doesn't fit beside it */}
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <ProblemLink problemId={p.id} className="text-ink after:absolute after:inset-0">
                            {p.title}
                          </ProblemLink>
                          {elsewhere && <span className="text-caption whitespace-nowrap text-ink-subtle">Counts toward {elsewhere}</span>}
                        </div>
                      </TableCell>
                      <TableCell>
                        <DifficultyTag difficulty={p.difficulty} />
                      </TableCell>
                      <TableCell className="text-right text-ink-muted max-lg:hidden">{p.attempt_count}</TableCell>
                      <TableCell className="text-right text-ink-muted max-lg:pr-5">{p.best_score}</TableCell>
                      <TableCell className="text-right text-ink-subtle max-lg:hidden">
                        {p.last_attempt_at && formatDate(p.last_attempt_at)}
                      </TableCell>
                      <TableCell className="pl-0 text-right max-lg:hidden">
                        <ProblemMenuButton problem={p} />
                      </TableCell>
                    </TableRow>
                  </ProblemContextMenu>
                )
              })}
            </TableBody>
          </Table>
        )
      )}
    </Node>
  )
}
