import { useSyncExternalStore } from 'react'
import { isDemo } from '../api/config'
import { readStorage } from './storage'

// One recorder for the whole app, so recording keeps going while you move between pages.
// Chunks upload every few seconds; a refresh or crash loses at most one chunk.

type RecorderState =
  | { status: 'idle' }
  | { status: 'starting' | 'recording'; attemptId: number }
  | { status: 'error'; attemptId: number; message: string }

export const RECORD_KEY = 'rodeo.record'
// never in the demo, which takes no recordings
export const recordsByDefault = () => !isDemo() && readStorage(RECORD_KEY) === 'on'

const CHUNK_MS = 15_000
const MIME = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(
  (type) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type),
)

let state: RecorderState = { status: 'idle' }
let recorder: MediaRecorder | null = null
let uploads: Promise<void> = Promise.resolve()
const listeners = new Set<() => void>()

function set(next: RecorderState) {
  state = next
  listeners.forEach((listener) => listener())
}

export function useRecorder(): RecorderState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )
}

export async function startRecording(attemptId: number) {
  if (recorder || state.status === 'starting') return
  if (!MIME || !navigator.mediaDevices?.getUserMedia) {
    return set({ status: 'error', attemptId, message: "This browser can't record audio." })
  }
  set({ status: 'starting', attemptId })

  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch (error) {
    const blocked = error instanceof DOMException && error.name === 'NotAllowedError'
    return set({
      status: 'error',
      attemptId,
      message: blocked
        ? "Microphone is blocked. Allow it in your browser's site settings, then press Record."
        : `Couldn't start the microphone: ${(error as Error).message}`,
    })
  }

  // stopped while the permission prompt was up, or another start got there first
  if (recorder || (state as RecorderState).status !== 'starting') return stream.getTracks().forEach((track) => track.stop())

  const session = crypto.randomUUID()
  let seq = 0
  let offset = 0
  const active = new MediaRecorder(stream, { mimeType: MIME })
  active.ondataavailable = (event) => {
    if (!event.data.size) return
    const chunk = { attemptId, session, seq: seq++, offset, data: event.data }
    offset += event.data.size
    uploads = uploads.then(() => upload(chunk)).catch((error: Error) => {
      // a missing chunk would leave a hole in the file, so stop; the server refuses what follows it
      void stopRecording()
      set({ status: 'error', attemptId, message: `Recording stopped: ${error.message}` })
    })
  }
  active.onstop = () => stream.getTracks().forEach((track) => track.stop())
  active.start(CHUNK_MS)
  recorder = active
  set({ status: 'recording', attemptId })
}

async function upload({
  attemptId,
  session,
  seq,
  offset,
  data,
}: {
  attemptId: number
  session: string
  seq: number
  offset: number
  data: Blob
}) {
  // the offset lets the server drop a first try that landed before its retry
  const params = new URLSearchParams({ session_id: session, seq: String(seq), offset: String(offset), mime: MIME! })
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(`/api/attempts/${attemptId}/audio?${params}`, { method: 'POST', body: data }).catch(
      () => null,
    )
    if (response?.ok) return
    if (attempt === 3) throw new Error("couldn't upload audio")
    await new Promise((resolve) => setTimeout(resolve, attempt * 1000))
  }
}

/** Stops recording and resolves once every chunk has reached the server. */
export function stopRecording(): Promise<void> {
  const active = recorder
  recorder = null
  if (!active) {
    if (state.status === 'starting') set({ status: 'idle' })
    return uploads
  }
  return new Promise((resolve) => {
    // the final dataavailable fires before stop, so its upload is already queued
    // a failed upload's error stays up; this stop is its own cleanup
    const settle = () => {
      if (state.status !== 'error') set({ status: 'idle' })
    }
    active.addEventListener('stop', () => resolve(uploads.then(settle)), { once: true })
    active.stop()
  })
}

// Leaving mid-recording ends it; ask first.
window.addEventListener('beforeunload', (event) => {
  if (recorder) event.preventDefault()
})
