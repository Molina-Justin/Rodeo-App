import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { api, type Schemas } from '../api/client'
import { useStats } from '../api/stats'
import { WeeklyLines } from '../components/charts'
import { CopyForLlm } from '../components/copy-for-llm'
import { Page } from '../components/layout/page'
import { Button } from '../components/ui/button'
import { DifficultyDot, DifficultyTag } from '../components/ui/difficulty-tag'
import { EmptyState } from '../components/ui/empty-state'
import { Stat } from '../components/ui/stat'
import { Table, Td, Th, Tr } from '../components/ui/table'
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
                  <DifficultyDot difficulty={d} />
                  {DIFFICULTY_LABEL[d]} solved
                </span>
              }
            />
          ))}
        </div>

        {category.score != null && (
          <section>
            <h2 className="mb-5 text-section text-ink">Score trend</h2>
            <WeeklyLines
              data={stats.data.weeks.map((w, i) => ({ week: formatDay(w.start), score: category.trend[i] }))}
              series={[{ key: 'score', name: 'Score', color: 'var(--color-primary)' }]}
              format={String}
              domain={[0, 100]}
              ticks={SCORE_TICKS}
            />
          </section>
        )}

        <section>
          <div className="mb-3 flex min-h-8 items-center justify-between gap-4">
            <h2 className="text-section text-ink">Your problems</h2>
            {!!problems.data?.items.length && <CopyForLlm query={`category=${encodeURIComponent(slug)}`} />}
          </div>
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
                <thead>
                  <tr>
                    <Th>Title</Th>
                    <Th className="w-28 max-md:w-auto">Difficulty</Th>
                    <Th className="w-24 text-right max-md:hidden">Attempts</Th>
                    <Th className="w-20 text-right">Best</Th>
                    <Th className="w-36 text-right max-md:hidden">Last attempt</Th>
                  </tr>
                </thead>
                <tbody>
                  {problems.data.items.map((p) => (
                    <Tr key={p.id} interactive>
                      <Td>
                        <Link to={`/problems/${p.id}`} className="text-ink after:absolute after:inset-0">
                          {p.title}
                        </Link>
                      </Td>
                      <Td>
                        <DifficultyTag difficulty={p.difficulty} />
                      </Td>
                      <Td className="text-right text-ink-muted max-md:hidden">{p.attempt_count}</Td>
                      <Td className="text-right text-ink-muted">{p.best_score ?? '—'}</Td>
                      <Td className="text-right text-ink-subtle max-md:hidden">
                        {p.last_attempt_at ? formatDate(p.last_attempt_at) : '—'}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )
          )}
        </section>
      </div>
    </Page>
  )
}
