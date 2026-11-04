import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useToast } from '../components/ui/use-toast'
import { api, type Schemas } from './client'

export function useCatalog() {
  return useQuery({ queryKey: ['problems', 'catalog'], queryFn: () => api<Schemas['CatalogOut']>('/problems/catalog') })
}

/** Pull the full problem list from LeetCode; every problems query refreshes after. */
export function useSyncProblems() {
  const toast = useToast()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api<{ synced: number }>('/problems/sync', { method: 'POST' }),
    onSuccess: ({ synced }) => {
      toast(`Synced ${synced.toLocaleString()} problems`)
      queryClient.invalidateQueries({ queryKey: ['problems'] })
    },
  })
}
