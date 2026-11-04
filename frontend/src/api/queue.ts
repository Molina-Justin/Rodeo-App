import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useToast } from '../components/ui/use-toast'
import { api, type Schemas } from './client'

export type QueueProblem = Schemas['ProblemOut']
export type PlanPreview = Schemas['PlanPreview']
export const queueKey = ['queue']

export function useQueue() {
  return useQuery({ queryKey: queueKey, queryFn: () => api<QueueProblem[]>('/queue') })
}

/** Saves the whole new order, showing it at once and putting the old one back if saving fails. */
export function useSetQueue() {
  const queryClient = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: (problems: QueueProblem[]) =>
      api<QueueProblem[]>('/queue', { method: 'PUT', body: JSON.stringify({ problem_ids: problems.map((p) => p.id) }) }),
    onMutate: (problems) => {
      const previous = queryClient.getQueryData<QueueProblem[]>(queueKey)
      queryClient.setQueryData(queueKey, problems)
      return previous
    },
    onError: (error, _, previous) => {
      queryClient.setQueryData(queueKey, previous)
      toast(`Couldn't save Up next: ${error.message}`)
    },
    onSuccess: (queue) => queryClient.setQueryData(queueKey, queue),
  })
}
