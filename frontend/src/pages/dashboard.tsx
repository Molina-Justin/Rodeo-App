import { useState } from 'react'
import { Link } from 'react-router'
import { type Stats, useStats } from '../api/stats'
import { type Series, type WeekRow, WeeklyChart } from '../components/charts'
import { Page } from '../components/layout/page'
import { Section } from '../components/layout/section'
import { RatingLegend, TopicMap } from '../components/topic-map'
import { Button } from '../components/ui/button'
import { DifficultyDot } from '../components/ui/difficulty-tag'
import { EmptyState } from '../components/ui/empty-state'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { Stat } from '../components/ui/stat'
import { DIFFICULTIES, DIFFICULTY_LABEL } from '../lib/difficulty'
import { SCORE_TICKS } from '../lib/rating'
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
      <Section title="Topics" action={<RatingLegend />}>
        <TopicMap categories={stats.categories} />
      </Section>
      {started && <Charts stats={stats} />}
    </div>
  )
}

function Totals({ stats }: { stats: Stats }) {
  const solved = DIFFICULTIES.reduce((n, d) => n + stats.counts[d].solved, 0)
  return (
    <div className="grid grid-cols-3 gap-6 lg:flex lg:gap-x-12">
      <Stat value={solved} label="Solved" />
      {DIFFICULTIES.map((d) => (
        <Stat
          key={d}
          value={stats.counts[d].solved}
          label={
            <span className="inline-flex items-center gap-1.5">
              <DifficultyDot difficulty={d} />
              {DIFFICULTY_LABEL[d]}
            </span>
          }
        />
      ))}
      <Stat value={stats.attempts} label="Attempts" />
      <Stat value={stats.streak} label="Day streak" />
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
    </div>
  )
}
