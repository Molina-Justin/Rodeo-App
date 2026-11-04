import { useQuery } from '@tanstack/react-query'
import { api, type Schemas } from './client'

export type Stats = Schemas['Stats']
export type CategoryStats = Schemas['CategoryStats']

export function useStats() {
  return useQuery({ queryKey: ['stats'], queryFn: () => api<Stats>('/stats') })
}
