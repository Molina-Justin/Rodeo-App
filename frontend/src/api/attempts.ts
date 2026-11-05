import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { useChrome } from '../components/layout/chrome-context'
import { useToast } from '../components/ui/use-toast'
import { recordsByDefault, startRecording, stopRecording } from '../lib/recorder'
import { readStorage, writeStorage } from '../lib/storage'
import { api, type Schemas } from './client'

export type Attempt = Schemas['AttemptOut']
export const currentAttemptKey = ['attempts', 'current']

export function useCurrentAttempt() {
  return useQuery({
    queryKey: currentAttemptKey,
    queryFn: () => api<Attempt | null>('/attempts/current'),
  })
}

/** Opens LeetCode in a new tab (synchronously, so popup blockers allow it) and starts the timer; the page stays put. */
export function useStartAttempt() {
  const current = useCurrentAttempt()
  const { openAttempt } = useChrome()
  const toast = useToast()
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (problemId: number) =>
      api<Attempt>('/attempts', { method: 'POST', body: JSON.stringify({ problem_id: problemId }) }),
  })

  function start(problem: { id: number; url: string }) {
    if (current.data) {
      toast(`Finish or discard your attempt on ${current.data.problem.title} first.`)
      openAttempt()
      return
    }
    if (problem.url) {
      const tab = window.open(problem.url, '_blank')
      if (tab) tab.opener = null
    }
    mutation.mutate(problem.id, {
      onSuccess: (attempt) => {
        queryClient.setQueryData(currentAttemptKey, attempt)
        queryClient.invalidateQueries({ queryKey: ['stats'] })
        if (recordsByDefault()) void startRecording(attempt.id)
      },
      onError: (error) => toast(error.message),
    })
  }

  return { start, isPending: mutation.isPending }
}

// When "Finish" was pressed, kept per attempt so the stopped time survives a refresh
// and the title-row pill and attempt sheet agree.
const finishedKey = (id: number) => `rodeo.finished.${id}`
const listeners = new Set<() => void>()

export function setFinishedAt(id: number, at: number | null) {
  writeStorage(finishedKey(id), at === null ? null : String(at))
  listeners.forEach((listener) => listener())
}

/** Stops the clock and any recording, once: the attempt sheet only opens to log. */
export function finishAttempt(id: number) {
  if (readStorage(finishedKey(id)) !== null) return
  setFinishedAt(id, Date.now())
  void stopRecording()
}

/** Restarts the clock, and the recording when that's the remembered choice. */
export function resumeAttempt(id: number) {
  setFinishedAt(id, null)
  if (recordsByDefault()) void startRecording(id)
}

/** Unsaved answers in the attempt sheet, so closing it or a refresh loses nothing. */
export const draftKey = (id: number) => `rodeo.draft.${id}`

/** Drops what the browser kept for an attempt once it's logged or discarded. */
export function forgetAttempt(id: number) {
  setFinishedAt(id, null)
  writeStorage(draftKey(id), null)
}

/** Drops it for every attempt: after a restore or a wipe the same ids are other attempts. */
export function forgetAllAttempts() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (/^rodeo\.(draft|finished)\./.test(key)) localStorage.removeItem(key)
    }
  } catch {
    // storage unavailable: nothing was kept
  }
}

export function useFinishedAt(id: number | undefined): number | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => {
      const value = id === undefined ? null : readStorage(finishedKey(id))
      return value === null ? null : Number(value)
    },
  )
}
