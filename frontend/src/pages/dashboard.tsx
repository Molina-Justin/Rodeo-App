import { type ReactNode, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useStartAttempt } from '../api/attempts'
import { type CategoryStats, type Stats, useStats } from '../api/stats'
import { ActivityHeatmap } from '../components/activity-heatmap'
import { GlowChart } from '../components/glow-chart'
import { Page } from '../components/layout/page'
import { Sparkline } from '../components/sparkline'
import { RatingBadge, RatingLegend, ScoreBar, TopicMap } from '../components/topic-map'
import { Button } from '../components/ui/button'
import { DifficultyBars } from '../components/ui/difficulty-tag'
import { EmptyState } from '../components/ui/empty-state'
import { Node } from '../components/ui/node'
import { Delta, Metric, Trend } from '../components/metric'
import { ProblemRow } from '../components/problem-row'
import { CopyIcon } from '../components/ui/icons'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { Tip } from '../components/ui/tooltip'
import { TRIPS } from '../lib/answers'
import { useCopyForLlm } from '../lib/copy-for-llm'
import { DIFFICULTIES, DIFFICULTY_LABEL } from '../lib/difficulty'
import { useWeeksThatFit } from '../lib/heatmap'
import { useMedia } from '../lib/media'
import { RATINGS, ratingOf, SCORE_TICKS } from '../lib/rating'
import { readStorage, writeStorage } from '../lib/storage'
import { formatDay, formatDue } from '../lib/time'
import { cn } from '@/lib/utils'

// how far back "Change" and the topic sparklines look: 8 weeks, so 9 week-end points
const CHANGE_WEEKS = 8
// the headline charts' range
const HISTORY_WEEKS = 26
// over this many due, reviews pile up faster than 3 a day clear them
const BACKLOG = 9

export default function Dashboard() {
  const stats = useStats()
  return (
    <Page title="Dashboard">
      {stats.isError ? (
        <EmptyState
          message={`Couldn't load your progress: ${stats.error.message}`}
          action={<Button onClick={() => stats.refetch()}>Try again</Button>}
        />
      ) : (
        stats.data && <Overview stats={stats.data} />
      )}
    </Page>
  )
}

const VIEW_KEY = 'rodeo.topicView'
const VIEW_LABEL = { table: 'Table', map: 'Map' }
type View = keyof typeof VIEW_LABEL

function Overview({ stats }: { stats: Stats }) {
  // the map needs a wide frame; below it the table shows alone
  const wide = useMedia('(min-width: 1280px)')
  const views: View[] = wide ? ['table', 'map'] : ['table']
  const [saved, setSaved] = useState(() => readStorage(VIEW_KEY))
  const view = views.find((v) => v === saved) ?? views[0]

  function choose(next: string) {
    writeStorage(VIEW_KEY, next)
    setSaved(next)
  }

  const topics = <Topics categories={stats.categories} view={view} views={views} onView={choose} />
  if (!stats.attempts) {
    return (
      <div className="grid gap-5">
        <EmptyState
          message="Log an attempt and your progress shows up here."
          action={
            <Button asChild variant="primary">
              <Link to="/problems">Browse problems</Link>
            </Button>
          }
        />
        {topics}
      </div>
    )
  }

  const weeks = stats.weeks.slice(-HISTORY_WEEKS)
  const labels = weeks.map((w) => formatDay(w.start))
  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* the cards follow their column's width, which the sidebar and the review card both take from */}
        <div className="@container grid grid-cols-1 content-start gap-5">
          <div className="grid grid-cols-1 gap-5 @md:grid-cols-2 @xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <Readiness readiness={stats.readiness.slice(-HISTORY_WEEKS)} labels={labels} className="@md:col-span-2 @xl:col-span-1" />
            <Solved stats={stats} />
            <Attempts weeks={weeks} labels={labels} total={stats.attempts} />
          </div>
          <Activity days={stats.days} solved={stats.solved_days} streak={stats.streak} />
        </div>
        {/* the next thing to do: beside the numbers when there's room, above them when there isn't */}
        <Review review={stats.review} className="max-xl:order-first" />
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Tripped counts={stats.tripped} />
        <SolveTimes seconds={stats.solve_sec} target={stats.target_min} />
      </div>
      {topics}
    </div>
  )
}

// port colours: clean, slow, tripped
const CLEAN = 'var(--color-easy)'
const SLOW = 'var(--color-medium)'
const TRIPPED = 'var(--color-hard)'

/** A dashboard node: its label with a caption or control on the right, then the content in its body. */
function Block({
  title,
  aside,
  port,
  order,
  children,
  className,
}: {
  title: string
  aside?: ReactNode
  port?: string
  order: number
  children: ReactNode
  className?: string
}) {
  return (
    <Node title={title} aside={aside} port={port} order={order} className={cn('h-full', className)} bodyClassName="pt-1">
      {children}
    </Node>
  )
}

function Readiness({ readiness, labels, className }: { readiness: (number | null)[]; labels: string[]; className?: string }) {
  const now = readiness.at(-1) ?? null
  const before = readiness.at(-1 - CHANGE_WEEKS) ?? null
  const ready = SCORE_TICKS.at(-2)!
  return (
    <Metric
      label="Readiness"
      port={now == null ? undefined : RATINGS[ratingOf(now)].color}
      order={0}
      className={className}
      value={now ?? '—'}
      unit={now == null ? undefined : '/ 100'}
      note={
        now != null && (
          <>
            <RatingBadge rating={ratingOf(now)} />
            {before != null && <Trend value={now - before} over={`in ${CHANGE_WEEKS} weeks`} />}
          </>
        )
      }
    >
      <GlowChart
        values={readiness}
        labels={labels}
        domain={[0, 100]}
        reference={{ value: ready, label: `Interview-ready ${ready}` }}
        label={`Readiness over the last ${readiness.length} weeks${now == null ? '' : `, now ${now}`}`}
        className="mt-auto h-28"
      />
    </Metric>
  )
}

const FILL = { easy: 'bg-easy', medium: 'bg-medium', hard: 'bg-hard' }

function Solved({ stats }: { stats: Stats }) {
  const solved = DIFFICULTIES.reduce((n, d) => n + stats.counts[d].solved, 0)
  return (
    <Metric label="Problems solved" order={1} value={solved} note={stats.newly_solved > 0 && <Trend value={stats.newly_solved} over="in 30 days" />}>
      <div className="mt-auto grid gap-3 px-5 pt-5 pb-5">
        <span aria-hidden className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-hairline-strong">
          {DIFFICULTIES.map((d) => (
            <span key={d} className={cn('rounded-full', FILL[d])} style={{ flexGrow: stats.counts[d].solved }} />
          ))}
        </span>
        <dl className="grid gap-1.5">
          {DIFFICULTIES.map((d) => (
            <div key={d} className="flex items-center justify-between gap-3">
              <dt className="inline-flex items-center gap-2 text-caption text-ink-subtle">
                <DifficultyBars difficulty={d} />
                {DIFFICULTY_LABEL[d]}
              </dt>
              <dd className="text-label text-ink tabular-nums">{stats.counts[d].solved}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Metric>
  )
}

function Attempts({ weeks, labels, total }: { weeks: Stats['weeks']; labels: string[]; total: number }) {
  const counts = weeks.map((w) => w.attempts)
  const average = Math.round(counts.reduce((sum, n) => sum + n, 0) / (counts.length || 1))
  return (
    <Metric
      label="Attempts this week"
      port={(counts.at(-1) ?? 0) >= average ? CLEAN : SLOW}
      order={2}
      value={counts.at(-1) ?? 0}
      note={
        <span className="text-caption text-ink-subtle tabular-nums">
          {counts.at(-2) ?? 0} last week · {total} in all
        </span>
      }
    >
      <GlowChart
        values={counts}
        labels={labels}
        domain={[0, Math.max(1, ...counts)]}
        reference={{ value: average, label: `Average ${average}` }}
        format={(n) => `${n} ${n === 1 ? 'attempt' : 'attempts'}`}
        label={`Attempts per week over the last ${counts.length} weeks`}
        className="mt-auto h-28"
      />
    </Metric>
  )
}

function Activity({ days, solved, streak }: { days: Stats['days']; solved: Stats['solved_days']; streak: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const { weeks, cell } = useWeeksThatFit(ref)
  const practiceDays = Object.keys(days).length
  return (
    <Block title="Activity" port={streak > 0 ? CLEAN : undefined} order={3} aside={weeks > 0 && `Last ${weeks} weeks`}>
      <dl className="flex flex-wrap gap-x-10 gap-y-3 px-5 pt-3">
        <div className="grid gap-1">
          <dt className="text-caption text-ink-subtle">Streak</dt>
          <dd className="font-display text-display-sm text-ink tabular-nums">
            {streak}
            <span className="ml-1 font-sans text-body tracking-normal text-ink-subtle">{streak === 1 ? 'day' : 'days'}</span>
          </dd>
        </div>
        <div className="grid gap-1">
          <dt className="text-caption text-ink-subtle">Practice days this year</dt>
          <dd className="font-display text-display-sm text-ink tabular-nums">{practiceDays}</dd>
        </div>
      </dl>
      <div ref={ref} className="mx-5 mt-5 mb-5 flex-1">
        <ActivityHeatmap days={days} solved={solved} weeks={weeks} cell={cell} />
      </div>
    </Block>
  )
}

/** Problems due to be solved again from memory, most days late first, each a click from a new attempt. */
function Review({ review, className }: { review: Stats['review']; className?: string }) {
  const startAttempt = useStartAttempt()
  const { items, due, reviewed_today: reviewed, per_day: perDay, next_due: next } = review
  return (
    <Node title="Due for review" live order={2} className={className} bodyClassName="p-5">
      {due > 0 ? (
        <p className="text-caption text-ink-subtle tabular-nums">
          <span className="mr-1.5 font-display text-display-sm text-ink">{due}</span>due · most overdue first
        </p>
      ) : (
        <p className="text-caption text-ink-subtle">Problems you don’t solve cleanly come back here</p>
      )}
      {items.length === 0 ? (
        <p className="mt-6 max-w-[36ch] text-body text-ink-muted">
          {reviewed >= perDay && due > 0
            ? `${reviewed} reviewed today. The rest come back tomorrow.`
            : next
              ? `${reviewed ? `${reviewed} reviewed today. ` : ''}Nothing due. Next review ${formatDay(next)}.`
              : 'Nothing to review yet. They come back spaced out until they stick.'}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-hairline">
          {items.map((item) => (
            <ProblemRow
              key={item.problem_id}
              problemId={item.problem_id}
              leetcodeId={item.leetcode_id}
              title={item.title}
              outcome={item.outcome}
              meta={formatDue(item)}
              action={
                <Button
                  className="relative"
                  title="Solve it again from memory (opens LeetCode)"
                  disabled={startAttempt.isPending}
                  onClick={() => startAttempt.start({ id: item.problem_id, url: item.url })}
                >
                  Redo
                </Button>
              }
            />
          ))}
        </ul>
      )}
      {due > BACKLOG && (
        <p className="mt-4 text-caption text-ink-subtle">{due} waiting. Log fewer new problems for a few days so they drain.</p>
      )}
      {/* only when the list above doesn't already show them all */}
      {due > items.length && (
        <div className="mt-auto pt-6">
          <Button asChild className="h-10 w-full">
            <Link to="/problems?due=true">See all {due} due</Link>
          </Button>
        </div>
      )}
    </Node>
  )
}

function Topics({
  categories,
  view,
  views,
  onView,
}: {
  categories: CategoryStats[]
  view: View
  views: View[]
  onView: (view: string) => void
}) {
  return (
    <Tabs value={view} onValueChange={onView}>
      <Block
        title="Topics"
        order={6}
        className="overflow-hidden"
        aside={
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {view === 'map' ? <RatingLegend /> : <span className="text-caption text-ink-subtle">Weakest first</span>}
            {views.length > 1 && (
              <TabsList aria-label="Topic view">
                {views.map((v) => (
                  <TabsTrigger key={v} value={v}>
                    {VIEW_LABEL[v]}
                  </TabsTrigger>
                ))}
              </TabsList>
            )}
          </div>
        }
      >
        <TabsContent value="table">
          <TopicTable categories={categories} />
        </TabsContent>
        <TabsContent value="map" className="dot-grid mt-4 border-t border-hairline p-6">
          <TopicMap categories={categories} />
        </TabsContent>
      </Block>
    </Tabs>
  )
}

// a table inside a card: no sticky frame-coloured header, edges padded like the card heading
const HEAD = 'static h-9 bg-transparent'

/** Every topic, weakest first and unstarted ones last: rating, score, its last 8 weeks and the change over them. */
function TopicTable({ categories }: { categories: CategoryStats[] }) {
  const rows = [...categories].sort((a, b) => (a.score ?? 101) - (b.score ?? 101))
  return (
    <Table className="mx-0 mt-2 w-full [&_tr>*:first-child]:pl-5 [&_tr>*:last-child]:pr-5">
      <TableHeader>
        <TableRow>
          <TableHead className={HEAD}>Topic</TableHead>
          <TableHead className={cn(HEAD, 'w-32 max-sm:hidden lg:w-[16%]')}>Rating</TableHead>
          <TableHead className={cn(HEAD, 'w-32 max-sm:w-24 lg:w-[18%]')}>Score</TableHead>
          <TableHead className={cn(HEAD, 'w-[12%] max-xl:hidden')}>{CHANGE_WEEKS} weeks</TableHead>
          <TableHead className={cn(HEAD, 'w-20 text-right max-sm:w-16 lg:w-[10%]')}>Change</TableHead>
          <TableHead className={cn(HEAD, 'w-16 max-sm:hidden lg:w-[22%] lg:pl-10')}>Solved</TableHead>
          <TableHead className={cn(HEAD, 'w-16 pl-0 text-right max-md:hidden')}>
            <span aria-hidden>Copy</span>
            <span className="sr-only">Copy for LLM</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="[&>tr:last-child>td]:border-b-0">
        {rows.map((c) => {
          const then = c.trend.at(-1 - CHANGE_WEEKS)
          return (
            <TableRow key={c.slug} className="hover:bg-surface-2/60">
              <TableCell>
                <Link to={`/categories/${c.slug}`} className="rounded-sm text-body text-ink underline-offset-4 hover:underline lg:whitespace-nowrap">
                  {c.name}
                </Link>
              </TableCell>
              <TableCell className="max-sm:hidden">
                <RatingBadge rating={c.rating} />
              </TableCell>
              <TableCell>
                <span className="flex items-center gap-3">
                  <ScoreBar category={c} className="w-16 max-sm:w-10" />
                  <span className="text-label text-ink tabular-nums">{c.score}</span>
                </span>
              </TableCell>
              <TableCell className="max-xl:hidden">
                <Sparkline values={c.trend.slice(-1 - CHANGE_WEEKS)} domain={[0, 100]} width={72} height={20} />
              </TableCell>
              <TableCell className="text-right text-body">{c.score != null && then != null && <Delta value={c.score - then} />}</TableCell>
              <TableCell className="text-body text-ink-subtle tabular-nums max-sm:hidden lg:pl-10">
                {/* each difficulty from 1024px, where the table has room; the total below */}
                <span className="lg:hidden">{DIFFICULTIES.reduce((n, d) => n + c.counts[d].solved, 0)}</span>
                <span className="flex gap-4 max-lg:hidden" aria-label={DIFFICULTIES.map((d) => `${c.counts[d].solved} ${d}`).join(', ')}>
                  {DIFFICULTIES.map((d) => (
                    <span key={d} aria-hidden className="inline-flex w-10 items-center gap-1.5 text-body tabular-nums">
                      <DifficultyBars difficulty={d} />
                      <span className={c.counts[d].solved ? 'text-ink' : 'text-ink-tertiary'}>{c.counts[d].solved}</span>
                    </span>
                  ))}
                </span>
              </TableCell>
              <TableCell className="py-0 pl-0 text-right max-md:hidden">
                {c.score != null && <CopyTopic slug={c.slug} name={c.name} />}
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

/** Copy a topic's attempts for an LLM straight from the table, without opening the topic. */
function CopyTopic({ slug, name }: { slug: string; name: string }) {
  const { copy, copying } = useCopyForLlm()
  return (
    <Tip label="Copy for LLM">
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Copy ${name} for LLM`}
        disabled={copying}
        onClick={() => copy(`category=${encodeURIComponent(slug)}`)}
        className="text-ink-subtle hover:text-ink"
      >
        <CopyIcon />
      </Button>
    </Tip>
  )
}

// a bar's fill: blue into violet, lit like the chart lines
const GLOW_BAR = 'bg-[linear-gradient(90deg,var(--color-primary),var(--color-violet))] shadow-[0_2px_8px_-2px_color-mix(in_srgb,var(--color-violet)_70%,transparent)]'

/** The tags picked when logging, over the last 30 days, most first. */
function Tripped({ counts }: { counts: Stats['tripped'] }) {
  const rows = TRIPS.map((trip) => ({ ...trip, count: counts[trip.value] ?? 0 })).sort((a, b) => b.count - a.count)
  const most = rows[0].count
  return (
    <Block title="What trips you up" port={most > 0 ? TRIPPED : undefined} order={4} aside="Last 30 days">
      {most === 0 ? (
        <p className="px-5 pt-2 pb-5 text-body text-ink-subtle">
          Tag what tripped you up when you log an attempt, and the pattern shows up here.
        </p>
      ) : (
        <ul className="grid gap-3.5 px-5 pt-4 pb-5">
          {rows.map((row) => (
            <li key={row.value} className="grid grid-cols-[minmax(0,1fr)_32%_1.5rem] items-center gap-3 max-sm:grid-cols-[minmax(0,1fr)_24%_1.5rem]">
              <span className="truncate text-body text-ink-muted" title={row.label}>
                {row.label}
              </span>
              <span aria-hidden className="h-1.5 rounded-full bg-hairline">
                {row.count > 0 && <span className={cn('block h-full rounded-full', GLOW_BAR)} style={{ width: `${(row.count / most) * 100}%` }} />}
              </span>
              <span className="text-right text-body text-ink tabular-nums">{row.count}</span>
            </li>
          ))}
        </ul>
      )}
    </Block>
  )
}

/** Median time to solve per difficulty over the last 30 days; the bar's midpoint is the target, so past it turns amber. */
function SolveTimes({ seconds, target }: { seconds: Stats['solve_sec']; target: Stats['target_min'] }) {
  const slow = DIFFICULTIES.some((d) => seconds[d] != null && Math.round(seconds[d] / 60) > target[d])
  return (
    <Block title="Time to solve" port={slow ? SLOW : CLEAN} order={5} aside="Median vs target, last 30 days">
      {/* spread over the card's height when it sits beside the taller What trips you up */}
      <ul className="grid flex-1 content-between gap-5 px-5 pt-4 pb-5">
        {DIFFICULTIES.map((d) => {
          const minutes = seconds[d] == null ? null : Math.round(seconds[d] / 60)
          const over = minutes != null && minutes > target[d]
          return (
            <li key={d} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5">
              <span className="inline-flex items-center gap-2 text-body text-ink-muted">
                <DifficultyBars difficulty={d} />
                {DIFFICULTY_LABEL[d]}
              </span>
              <span aria-hidden className="relative col-span-2 row-start-2 h-1.5 rounded-full bg-hairline">
                {minutes != null && (
                  <span
                    className={cn(
                      'block h-full rounded-full',
                      over
                        ? 'bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-medium)_55%,transparent),var(--color-medium))]'
                        : 'bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-easy)_55%,transparent),var(--color-easy))]',
                    )}
                    style={{ width: `${Math.min(100, (minutes / (2 * target[d])) * 100)}%` }}
                  />
                )}
                <span className="absolute -top-1 left-1/2 h-3.5 w-px bg-ink-tertiary" />
              </span>
              <span className="text-right text-caption text-ink-subtle tabular-nums">
                {minutes == null ? (
                  'No solves'
                ) : (
                  <>
                    <span className="font-display text-[18px] leading-none font-normal text-ink">{minutes}m</span> / {target[d]}m
                  </>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </Block>
  )
}
