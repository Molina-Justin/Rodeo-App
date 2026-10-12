import { useState } from 'react'
import { Link } from 'react-router'
import { type CategoryStats, type Stats, useStats } from '../api/stats'
import { type Series, type WeekRow, WeeklyChart } from '../components/charts'
import { Page } from '../components/layout/page'
import { Section } from '../components/layout/section'
import { RatingLegend, TopicGrid, TopicMap } from '../components/topic-map'
import { Button } from '../components/ui/button'
import { DifficultyBars } from '../components/ui/difficulty-tag'
import { EmptyState } from '../components/ui/empty-state'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { TRIPS } from '../lib/answers'
import { DIFFICULTIES, DIFFICULTY_LABEL } from '../lib/difficulty'
import { SCORE_TICKS } from '../lib/rating'
import { useMedia } from '../lib/media'
import { readStorage, writeStorage } from '../lib/storage'
import { formatDay } from '../lib/time'

// four-week window: one slow solve shouldn't spike the line
const WINDOW = 4
function rollingMedian(values: (number | null)[], i: number) {
  const seen = values.slice(Math.max(0, i - WINDOW + 1), i + 1).filter((v) => v != null).sort((a, b) => a - b)
  if (!seen.length) return null
  const mid = seen.length >> 1
  return seen.length % 2 ? seen[mid] : (seen[mid - 1] + seen[mid]) / 2
}

const SOLVE_SERIES: Series[] = DIFFICULTIES.map((d) => ({ key: d, name: DIFFICULTY_LABEL[d], color: `var(--color-${d})` }))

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

function Overview({ stats }: { stats: Stats }) {
  const started = stats.attempts > 0
  return (
    <div className="space-y-12">
      {started ? (
        <Totals stats={stats} />
      ) : (
        <EmptyState
          message="Log an attempt and your progress shows up here."
          action={
            <Button asChild variant="primary">
              <Link to="/problems">Browse problems</Link>
            </Button>
          }
        />
      )}
      <Topics categories={stats.categories} />
      {started && <Charts stats={stats} />}
    </div>
  )
}

const VIEW_KEY = 'rodeo.topicView'
const VIEW_LABEL = { map: 'Map', grid: 'Grid' }

function Topics({ categories }: { categories: CategoryStats[] }) {
  // the map needs a wide frame; below it the grid shows alone
  const wide = useMedia('(min-width: 1280px)')
  const views = (['map', 'grid'] as const).filter((v) => v === 'grid' || wide)
  const [saved, setSaved] = useState(() => readStorage(VIEW_KEY))
  const view = views.find((v) => v === saved) ?? views[0]

  function choose(next: string) {
    writeStorage(VIEW_KEY, next)
    setSaved(next)
  }

  return (
    <Tabs value={view} onValueChange={choose}>
      <Section
        title="Topics"
        action={
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <RatingLegend />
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
        <TabsContent value="map">
          <TopicMap categories={categories} />
        </TabsContent>
        <TabsContent value="grid">
          <TopicGrid categories={categories} />
        </TabsContent>
      </Section>
    </Tabs>
  )
}

const FILL = { easy: 'bg-easy', medium: 'bg-medium', hard: 'bg-hard' }

/** How much is solved: the total, a bar split by difficulty, then each difficulty's count. */
function Totals({ stats }: { stats: Stats }) {
  const solved = DIFFICULTIES.reduce((n, d) => n + stats.counts[d].solved, 0)
  return (
    <div className="grid gap-2 sm:max-w-2xl">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p className="text-section text-ink">{solved} solved</p>
        <p className="text-caption text-ink-subtle">
          {stats.attempts} attempts · {stats.streak}-day streak
        </p>
      </div>
      <div aria-hidden className="flex h-0.75 gap-0.5 overflow-hidden rounded-full bg-hairline-strong">
        {DIFFICULTIES.map((d) => (
          <span key={d} className={FILL[d]} style={{ flexGrow: stats.counts[d].solved }} />
        ))}
      </div>
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-caption text-ink-subtle">
        {DIFFICULTIES.map((d) => (
          <span key={d} className="inline-flex items-center gap-1.5">
            <DifficultyBars difficulty={d} />
            <span className="text-label text-ink tabular-nums">{stats.counts[d].solved}</span>
            {DIFFICULTY_LABEL[d].toLowerCase()}
          </span>
        ))}
      </p>
    </div>
  )
}

function Charts({ stats }: { stats: Stats }) {
  const scored = stats.categories.filter((c) => c.score != null)
  const [slug, setSlug] = useState(scored[0]?.slug)
  const category = scored.find((c) => c.slug === slug) ?? scored[0]
  const minutes = (seconds: number | null) => (seconds == null ? null : Math.round(seconds / 60))
  const solve = Object.fromEntries(DIFFICULTIES.map((d) => [d, stats.weeks.map((w) => w.solve_sec[d])]))
  const rows: WeekRow[] = stats.weeks.map((w, i) => ({
    week: formatDay(w.start),
    attempts: w.attempts,
    ...Object.fromEntries(DIFFICULTIES.map((d) => [d, minutes(rollingMedian(solve[d], i))])),
    score: category?.trend[i] ?? null,
  }))

  return (
    <div className="grid gap-12 lg:grid-cols-2">
      <Section title="Attempts per week">
        <WeeklyChart
          data={rows}
          series={[{ key: 'attempts', name: 'Attempts', color: 'var(--color-primary)' }]}
          format={String}
        />
      </Section>
      <Section title="Time to solve" action={<span className="text-caption text-ink-subtle">Median of the last 4 weeks</span>}>
        <WeeklyChart data={rows} series={SOLVE_SERIES} format={(m) => `${m}m`} />
      </Section>
      {category && (
        <Section
          title="Score trend"
          className="lg:col-span-2"
          action={
            <div className="w-60 max-md:w-full">
              <Select value={category.slug} onValueChange={setSlug}>
                <SelectTrigger aria-label="Category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {scored.map((c) => (
                    <SelectItem key={c.slug} value={c.slug}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          }
        >
          <WeeklyChart
            data={rows}
            series={[{ key: 'score', name: 'Score', color: 'var(--color-primary)' }]}
            format={String}
            domain={[0, 100]}
            ticks={SCORE_TICKS}
          />
        </Section>
      )}
      <Tripped counts={stats.tripped} />
    </div>
  )
}

/** The tags picked when logging, over the last 30 days, most first. */
function Tripped({ counts }: { counts: Stats['tripped'] }) {
  const rows = TRIPS.map((trip) => ({ ...trip, count: counts[trip.value] ?? 0 })).sort((a, b) => b.count - a.count)
  const most = rows[0].count
  return (
    <Section
      title="What trips you up"
      className="lg:col-span-2"
      action={<span className="text-caption text-ink-subtle">Last 30 days</span>}
    >
      {most === 0 ? (
        <p className="text-body text-ink-subtle">Tag what tripped you up when you log an attempt, and the pattern shows up here.</p>
      ) : (
        <ul className="grid max-w-2xl gap-3">
          {rows.map((row) => (
            <li key={row.value} className="grid grid-cols-[8rem_1fr_2rem] items-center gap-4">
              <span className="text-body text-ink-muted">{row.label}</span>
              <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                <span className="block h-full rounded-full bg-primary/45" style={{ width: `${(row.count / most) * 100}%` }} />
              </span>
              <span className="text-right text-body text-ink tabular-nums">{row.count}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
