import { useState } from 'react'
import { Link } from 'react-router'
import { type Stats, useStats } from '../api/stats'
import { type Series, type WeekRow, WeeklyBars, WeeklyLines } from '../components/charts'
import { Page } from '../components/layout/page'
import { RatingLegend, TopicMap } from '../components/topic-map'
import { Button } from '../components/ui/button'
import { DifficultyDot } from '../components/ui/difficulty-tag'
import { EmptyState } from '../components/ui/empty-state'
import { Select } from '../components/ui/select'
import { Stat } from '../components/ui/stat'
import { DIFFICULTIES, DIFFICULTY_LABEL } from '../lib/difficulty'
import { SCORE_TICKS } from '../lib/rating'
import { formatDay } from '../lib/time'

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
      <section>
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 className="text-section text-ink">Topics</h2>
          <RatingLegend />
        </div>
        <TopicMap categories={stats.categories} />
      </section>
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
  const rows: WeekRow[] = stats.weeks.map((w, i) => ({
    week: formatDay(w.start),
    attempts: w.attempts,
    ...Object.fromEntries(DIFFICULTIES.map((d) => [d, minutes(w.solve_sec[d])])),
    score: category?.trend[i] ?? null,
  }))

  return (
    <div className="grid gap-12 lg:grid-cols-2">
      <section>
        <h2 className="mb-5 text-section text-ink">Attempts per week</h2>
        <WeeklyBars
          data={rows}
          series={{ key: 'attempts', name: 'Attempts', color: 'color-mix(in srgb, var(--color-primary) 55%, transparent)' }}
          format={String}
        />
      </section>
      <section>
        <h2 className="mb-5 text-section text-ink">Time to solve</h2>
        <WeeklyLines data={rows} series={SOLVE_SERIES} format={(m) => `${m}m`} />
      </section>
      {category && (
        <section className="lg:col-span-2">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <h2 className="text-section text-ink">Score trend</h2>
            <div className="w-60 max-md:w-full">
              <Select
                aria-label="Category"
                options={scored.map((c) => ({ value: c.slug, label: c.name }))}
                value={category.slug}
                onValueChange={setSlug}
              />
            </div>
          </div>
          <WeeklyLines
            data={rows}
            series={[{ key: 'score', name: 'Score', color: 'var(--color-primary)' }]}
            format={String}
            domain={[0, 100]}
            ticks={SCORE_TICKS}
          />
        </section>
      )}
    </div>
  )
}
