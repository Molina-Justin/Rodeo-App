import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { api, type Schemas } from '../api/client'
import { useStats } from '../api/stats'
import { WeeklyChart } from '../components/charts'
import { CopyForLlm } from '../components/copy-for-llm'
import { Page } from '../components/layout/page'
import { Section } from '../components/layout/section'
import { Button } from '../components/ui/button'
import { CheckIcon } from '../components/ui/icons'
import { DifficultyBars, DifficultyTag } from '../components/ui/difficulty-tag'
import { SolveStatus } from '../components/ui/solve-status'
import { EmptyState } from '../components/ui/empty-state'
import { Stat } from '../components/ui/stat'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { ProblemLink } from '../components/problem-sheet'
import { DIFFICULTIES, DIFFICULTY_LABEL } from '../lib/difficulty'
import { RATINGS, SCORE_TICKS } from '../lib/rating'
import { formatDate, formatDay } from '../lib/time'
import NotFound from './not-found'

export default function CategoryPage() {
  const { slug = '' } = useParams()
  const stats = useStats()
  const category = stats.data?.categories.find((c) => c.slug === slug)
  const problems = useQuery({
    queryKey: ['problems', 'category', slug],
    queryFn: () =>
      api<Schemas['ProblemPage']>(
        `/problems?category=${encodeURIComponent(slug)}&attempted=true&sort=last_attempted&order=desc&limit=500`,
      ),
    enabled: !!category,
  })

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
      <div className="space-y-12">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 xl:flex xl:flex-wrap xl:gap-x-10">
          {/* the rating leads, on its own row until the stats fit on one line from 1280px */}
          <Stat value={RATINGS[category.rating].label} label="Rating" className="col-span-full" />
          <Stat value={category.score ?? '—'} label="Score" />
          <Stat value={category.quality ?? '—'} label="Quality" />
          <Stat
            value={
              <>
                {Math.min(category.points, category.target)}
                <span className="text-ink-tertiary"> / {category.target}</span>
              </>
            }
            label="Coverage"
          />
          {DIFFICULTIES.map((d) => (
            <Stat
              key={d}
              value={
                <>
                  {category.counts[d].solved}
                  <span className="text-ink-tertiary"> / {category.counts[d].total}</span>
                </>
              }
              label={
                <span className="inline-flex items-center gap-1.5">
                  <DifficultyBars difficulty={d} />
                  {DIFFICULTY_LABEL[d]} solved
                </span>
              }
            />
          ))}
        </div>

        <ReadySteps category={category} needs={stats.data.ready_needs} />

        {category.score != null && (
          <Section title="Score trend">
            <WeeklyChart
              data={stats.data.weeks.map((w, i) => ({ week: formatDay(w.start), score: category.trend[i] }))}
              series={[{ key: 'score', name: 'Score', color: 'var(--color-primary)' }]}
              format={String}
              domain={[0, 100]}
              ticks={SCORE_TICKS}
            />
          </Section>
        )}

        <Section
          title="Your problems"
          action={!!problems.data?.items.length && <CopyForLlm query={`category=${encodeURIComponent(slug)}`} />}
        >
          {problems.isError ? (
            <EmptyState
              message={`Couldn't load your problems: ${problems.error.message}`}
              action={<Button onClick={() => problems.refetch()}>Try again</Button>}
            />
          ) : problems.data?.items.length === 0 ? (
            <EmptyState message={`No attempts in ${category.name} yet. Browse its problems to start one.`} />
          ) : (
            problems.data && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8">
                      <span className="sr-only">Status</span>
                    </TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead className="w-28 max-md:w-auto">Difficulty</TableHead>
                    <TableHead className="w-24 text-right max-md:hidden">Attempts</TableHead>
                    <TableHead className="w-20 text-right">Best</TableHead>
                    <TableHead className="w-36 text-right max-md:hidden">Last attempt</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {problems.data.items.map((p) => {
                    const elsewhere = scoredIn(p.id)
                    return (
                      <TableRow key={p.id} interactive>
                        <TableCell>{p.best_outcome && <SolveStatus outcome={p.best_outcome} />}</TableCell>
                        <TableCell>
                          {/* the note wraps whole, under the title when it doesn't fit beside it */}
                          <div className="flex flex-wrap items-baseline gap-x-2">
                            <ProblemLink problemId={p.id} className="text-ink after:absolute after:inset-0">
                              {p.title}
                            </ProblemLink>
                            {elsewhere && (
                              <span className="text-caption text-ink-subtle">Counts toward {elsewhere}</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <DifficultyTag difficulty={p.difficulty} />
                        </TableCell>
                        <TableCell className="text-right text-ink-muted max-md:hidden">{p.attempt_count}</TableCell>
                        <TableCell className="text-right text-ink-muted">{p.best_score}</TableCell>
                        <TableCell className="text-right text-ink-subtle max-md:hidden">
                          {p.last_attempt_at && formatDate(p.last_attempt_at)}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )
          )}
        </Section>
      </div>
    </Page>
  )
}

/** What Interview-ready asks for, ticked off as each is met; together they're the whole rule. */
function ReadySteps({ category, needs }: { category: Schemas['CategoryStats']; needs: Schemas['ReadyNeeds'] }) {
  const steps = [
    {
      done: category.points >= category.target,
      label: `Cover the topic: ${category.target} points from problems you've solved (medium 2, hard 3, easies up to a quarter)`,
      progress: `${Math.min(category.points, category.target)} of ${category.target}`,
    },
    {
      done: (category.quality ?? 0) >= needs.quality,
      // quality reads as a share: about how many new problems here you'd solve on your own, in time
      label: `Keep quality at ${needs.quality} or more, roughly the share of new problems here you'd solve on your own, in time`,
      progress:
        category.quality == null
          ? '—'
          : category.quality >= needs.quality
            ? `${category.quality}`
            : `${category.quality} of ${needs.quality}`,
    },
    {
      done: category.first_tries >= needs.first_tries,
      label: `Solve ${needs.first_tries} new mediums or hards on your own, in time, on the first try`,
      progress: `${Math.min(category.first_tries, needs.first_tries)} of ${needs.first_tries}`,
    },
  ]
  const done = steps.filter((step) => step.done).length
  return (
    <Section
      title="Interview-ready"
      className="max-w-3xl"
      action={
        <span className="text-caption text-ink-subtle">
          {done} of {steps.length} done
        </span>
      }
    >
      <ul>
        {steps.map((step) => (
          <li
            key={step.label}
            className="grid grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-hairline py-2.5 first:border-t"
          >
            {step.done ? (
              <CheckIcon aria-hidden className="text-primary" />
            ) : (
              <span aria-hidden className="size-4 rounded-full border-[1.5px] border-ink-tertiary" />
            )}
            <span className={step.done ? 'text-body text-ink-muted' : 'text-body text-ink'}>
              <span className="sr-only">{step.done ? 'Done: ' : 'To do: '}</span>
              {step.label}
            </span>
            <span className="text-caption text-ink-subtle tabular-nums">{step.progress}</span>
          </li>
        ))}
      </ul>
    </Section>
  )
}
