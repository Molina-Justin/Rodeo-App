import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { api, type Schemas } from '../api/client'
import { useStats } from '../api/stats'
import { WeeklyChart } from '../components/charts'
import { CopyForLlm } from '../components/copy-for-llm'
import { Page } from '../components/layout/page'
import { Section } from '../components/layout/section'
import { Button } from '../components/ui/button'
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
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:flex lg:gap-x-12">
          <Stat value={category.score ?? '—'} label="Score" />
          <Stat value={RATINGS[category.rating].label} label="Rating" />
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
                  {problems.data.items.map((p) => (
                    <TableRow key={p.id} interactive>
                      <TableCell>{p.best_outcome && <SolveStatus outcome={p.best_outcome} />}</TableCell>
                      <TableCell>
                        <ProblemLink problemId={p.id} className="text-ink after:absolute after:inset-0">
                          {p.title}
                        </ProblemLink>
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
                  ))}
                </TableBody>
              </Table>
            )
          )}
        </Section>
      </div>
    </Page>
  )
}
