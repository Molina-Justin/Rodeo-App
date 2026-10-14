import { type ReactNode, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useStartAttempt } from '../api/attempts'
import { type CategoryStats, type Stats, useStats } from '../api/stats'
import { ActivityHeatmap } from '../components/activity-heatmap'
import { Page } from '../components/layout/page'
import { ProblemLink } from '../components/problem-sheet'
import { Sparkline } from '../components/sparkline'
import { RatingBadge, RatingLegend, ScoreBar, TopicMap } from '../components/topic-map'
import { Button } from '../components/ui/button'
import { DifficultyBars } from '../components/ui/difficulty-tag'
import { EmptyState } from '../components/ui/empty-state'
import { Panel } from '../components/ui/panel'
import { SolveStatus } from '../components/ui/solve-status'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { TRIPS } from '../lib/answers'
import { DIFFICULTIES, DIFFICULTY_LABEL } from '../lib/difficulty'
import { useWeeksThatFit } from '../lib/heatmap'
import { useMedia } from '../lib/media'
import { ratingOf } from '../lib/rating'
import { readStorage, writeStorage } from '../lib/storage'
import { formatDate } from '../lib/time'
import { cn } from '@/lib/utils'

// how far back "Change" and the topic sparklines look: 8 weeks, so 9 week-end points
const CHANGE_WEEKS = 8
const UP_NEXT = 5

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

  return (
    <div className="grid gap-5">
      <Headline stats={stats} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Activity days={stats.days} />
        <UpNext redo={stats.redo} />
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <Tripped counts={stats.tripped} />
        <SolveTimes seconds={stats.solve_sec} target={stats.target_min} />
      </div>
      {topics}
    </div>
  )
}

/** A dashboard panel: its heading with a caption or control on the right, then the content. */
function Block({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <Panel className="flex h-full flex-col p-0">
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 pt-4">
        <h2 className="text-body font-medium text-ink">{title}</h2>
        {typeof aside === 'string' ? <span className="text-caption text-ink-subtle">{aside}</span> : aside}
      </div>
      {children}
    </Panel>
  )
}

function Delta({ value }: { value: number }) {
  return (
    <span className={cn('tabular-nums', value > 0 ? 'text-easy' : value < 0 ? 'text-hard' : 'text-ink-subtle')}>
      {value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0'}
    </span>
  )
}

const FILL = { easy: 'bg-easy', medium: 'bg-medium', hard: 'bg-hard' }

/** Four headline numbers in one panel, split by hairlines: two by two below 1024px. */
function Headline({ stats }: { stats: Stats }) {
  const solved = DIFFICULTIES.reduce((n, d) => n + stats.counts[d].solved, 0)
  const readiness = stats.readiness.at(-1) ?? null
  const before = stats.readiness.at(-1 - CHANGE_WEEKS) ?? null
  const weeks = stats.weeks.slice(-26)
  const practiceDays = Object.keys(stats.days).length
  return (
    <Panel className="grid grid-cols-2 gap-px overflow-hidden bg-hairline p-0 lg:grid-cols-4">
      <Kpi
        label="Problems solved"
        value={solved}
        aside={
          stats.newly_solved > 0 && (
            <span className="text-caption text-ink-subtle">
              <span className="text-easy tabular-nums">+{stats.newly_solved}</span> in 30 days
            </span>
          )
        }
      >
        <span aria-hidden className="flex h-0.75 gap-0.5 overflow-hidden rounded-full bg-hairline-strong">
          {DIFFICULTIES.map((d) => (
            <span key={d} className={FILL[d]} style={{ flexGrow: stats.counts[d].solved }} />
          ))}
        </span>
        <span className="text-caption text-ink-subtle tabular-nums">
          {DIFFICULTIES.map((d) => `${stats.counts[d].solved} ${DIFFICULTY_LABEL[d].toLowerCase()}`).join(' · ')}
        </span>
      </Kpi>
      <Kpi
        label="Readiness"
        value={readiness ?? '—'}
        aside={<Sparkline values={stats.readiness.slice(-26)} domain={[0, 100]} width={88} height={28} area className="max-sm:hidden" />}
      >
        {readiness != null && (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-ink-subtle">
            <RatingBadge rating={ratingOf(readiness)} />
            {before != null && (
              <span>
                <Delta value={readiness - before} /> in {CHANGE_WEEKS} weeks
              </span>
            )}
          </span>
        )}
      </Kpi>
      <Kpi
        label="Attempts this week"
        value={weeks.at(-1)?.attempts ?? 0}
        aside={
          <Sparkline
            values={weeks.map((w) => w.attempts)}
            domain={[0, Math.max(1, ...weeks.map((w) => w.attempts))]}
            width={88}
            height={28}
            area
            className="max-sm:hidden"
          />
        }
      >
        <span className="text-caption text-ink-subtle tabular-nums">
          {weeks.at(-2)?.attempts ?? 0} last week · {stats.attempts} in all
        </span>
      </Kpi>
      <Kpi label="Streak" value={stats.streak} unit={stats.streak === 1 ? 'day' : 'days'}>
        <span className="text-caption text-ink-subtle tabular-nums">
          {practiceDays} practice {practiceDays === 1 ? 'day' : 'days'} in the last year
        </span>
      </Kpi>
    </Panel>
  )
}

function Kpi({
  label,
  value,
  unit,
  aside,
  children,
}: {
  label: string
  value: ReactNode
  unit?: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="grid content-start gap-2 bg-surface-1 px-5 py-4 max-sm:px-4">
      <span className="text-caption text-ink-subtle">{label}</span>
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
        <span className="text-stat text-ink tabular-nums">
          {value}
          {unit && <span className="text-body text-ink-subtle"> {unit}</span>}
        </span>
        {aside}
      </div>
      {children}
    </div>
  )
}

function Activity({ days }: { days: Stats['days'] }) {
  const ref = useRef<HTMLDivElement>(null)
  const weeks = useWeeksThatFit(ref)
  return (
    <Block title="Activity" aside={weeks > 0 && `Last ${weeks} weeks`}>
      <div ref={ref} className="mx-5 mt-3 mb-5 flex-1">
        <ActivityHeatmap days={days} weeks={weeks} />
      </div>
    </Block>
  )
}

/** Problems last marked "Not yet" for solving again, longest waiting first, each a click from a new attempt. */
function UpNext({ redo }: { redo: Stats['redo'] }) {
  const startAttempt = useStartAttempt()
  return (
    <Block title="Up next" aside={redo.length > UP_NEXT ? `${UP_NEXT} of ${redo.length} marked "Not yet"` : 'Marked "Not yet"'}>
      {redo.length === 0 ? (
        <p className="px-5 pt-2 pb-5 text-body text-ink-subtle">
          Answer "Not yet" to solving a problem again and it waits here until you redo it.
        </p>
      ) : (
        <ul className="p-2">
          {redo.slice(0, UP_NEXT).map((item) => (
            <li
              key={item.problem_id}
              className="relative grid grid-cols-[1rem_minmax(0,1fr)_auto_auto] items-center gap-3 rounded-md py-1.5 pr-1.5 pl-3 transition-colors duration-120 ease-out hover:bg-surface-2"
            >
              <span>{item.outcome && <SolveStatus outcome={item.outcome} />}</span>
              <ProblemLink problemId={item.problem_id} className="truncate text-body text-ink after:absolute after:inset-0">
                {item.leetcode_id != null && <span className="mr-1.5 text-ink-subtle tabular-nums">{item.leetcode_id}</span>}
                {item.title}
              </ProblemLink>
              <span className="text-caption text-ink-subtle tabular-nums max-sm:hidden">{formatDate(item.attempted_at)}</span>
              <Button
                className="relative"
                title="Start an attempt (opens LeetCode)"
                disabled={startAttempt.isPending}
                onClick={() => startAttempt.start({ id: item.problem_id, url: item.url })}
              >
                Redo
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Block>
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
        <TabsContent value="map" className="p-5">
          <TopicMap categories={categories} />
        </TabsContent>
      </Block>
    </Tabs>
  )
}

// a table inside a panel: no sticky frame-coloured header, edges padded like the panel heading
const HEAD = 'static h-9 bg-transparent'

/** Every topic, weakest first and unstarted ones last: rating, score, its last 8 weeks and the change over them. */
function TopicTable({ categories }: { categories: CategoryStats[] }) {
  const rows = [...categories].sort((a, b) => (a.score ?? 101) - (b.score ?? 101))
  return (
    <Table className="mx-0 mt-2 w-full [&_tr>*:first-child]:pl-5 [&_tr>*:last-child]:pr-5">
      <TableHeader>
        <TableRow>
          <TableHead className={HEAD}>Topic</TableHead>
          <TableHead className={cn(HEAD, 'w-36 max-sm:hidden')}>Rating</TableHead>
          <TableHead className={cn(HEAD, 'w-32 max-sm:w-24')}>Score</TableHead>
          <TableHead className={cn(HEAD, 'w-24 max-xl:hidden')}>{CHANGE_WEEKS} weeks</TableHead>
          <TableHead className={cn(HEAD, 'w-20 text-right max-sm:w-16')}>Change</TableHead>
          <TableHead className={cn(HEAD, 'w-20 text-right max-sm:hidden')}>Solved</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="[&>tr:last-child>td]:border-b-0">
        {rows.map((c) => {
          const then = c.trend.at(-1 - CHANGE_WEEKS)
          return (
            <TableRow key={c.slug} interactive className="hover:bg-surface-2">
              <TableCell>
                <Link to={`/categories/${c.slug}`} className="text-body text-ink after:absolute after:inset-0 md:whitespace-nowrap">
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
              <TableCell className="text-right text-body text-ink-subtle tabular-nums max-sm:hidden">
                {DIFFICULTIES.reduce((n, d) => n + c.counts[d].solved, 0)}
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

/** The tags picked when logging, over the last 30 days, most first. */
function Tripped({ counts }: { counts: Stats['tripped'] }) {
  const rows = TRIPS.map((trip) => ({ ...trip, count: counts[trip.value] ?? 0 })).sort((a, b) => b.count - a.count)
  const most = rows[0].count
  return (
    <Block title="What trips you up" aside="Last 30 days">
      {most === 0 ? (
        <p className="px-5 pt-2 pb-5 text-body text-ink-subtle">
          Tag what tripped you up when you log an attempt, and the pattern shows up here.
        </p>
      ) : (
        <ul className="grid gap-3 px-5 pt-3 pb-5">
          {rows.map((row) => (
            <li key={row.value} className="grid grid-cols-[minmax(0,1fr)_28%_1.5rem] items-center gap-3 max-sm:grid-cols-[minmax(0,1fr)_20%_1.5rem]">
              <span className="truncate text-body text-ink-muted" title={row.label}>
                {row.label}
              </span>
              <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-hairline">
                <span className="block h-full rounded-full bg-primary/45" style={{ width: `${(row.count / most) * 100}%` }} />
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
  return (
    <Block title="Time to solve" aside="Median vs target, last 30 days">
      {/* spread over the panel's height when it sits beside the taller What trips you up */}
      <ul className="grid flex-1 content-between gap-4 px-5 pt-3 pb-5">
        {DIFFICULTIES.map((d) => {
          const minutes = seconds[d] == null ? null : Math.round(seconds[d] / 60)
          return (
            <li key={d} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5">
              <span className="inline-flex items-center gap-2 text-body text-ink-muted">
                <DifficultyBars difficulty={d} />
                {DIFFICULTY_LABEL[d]}
              </span>
              <span aria-hidden className="relative col-span-2 row-start-2 h-1.5 rounded-full bg-hairline">
                {minutes != null && (
                  <span
                    className={cn('block h-full rounded-full', minutes > target[d] ? 'bg-medium' : 'bg-easy')}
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
                    <span className="text-label text-ink">{minutes}m</span> / {target[d]}m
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
