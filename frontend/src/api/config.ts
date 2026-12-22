import { useQuery } from '@tanstack/react-query'
import { api, type Schemas } from './client'

let demo = false
/** Whether this is the public demo, once the config has loaded; for code outside components. */
export const isDemo = () => demo

export function useConfig() {
  return useQuery({
    queryKey: ['config'],
    queryFn: async () => {
      const config = await api<Schemas['ConfigOut']>('/config')
      demo = config.demo
      return config
    },
    staleTime: Infinity,
  })
}
