import { useSyncExternalStore } from 'react'
import { readStorage } from './storage'

// One recorder for the whole app, so recording keeps going while you move between pages.
// Chunks upload every few seconds; a refresh or crash loses at most one chunk.

type RecorderState =
  | { status: 'idle' }
  | { status: 'starting' | 'recording'; attemptId: number }
  | { status: 'error'; attemptId: number; message: string }

export const RECORD_KEY = 'rodeo.record'
export const recordsByDefault = () => readStorage(RECORD_KEY) === 'on'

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

  const session = crypto.randomUUID()
  let seq = 0
  const active = new MediaRecorder(stream, { mimeType: MIME })
  active.ondataavailable = (event) => {
    if (!event.data.size) return
    const chunk = { attemptId, session, seq: seq++, data: event.data }
    uploads = uploads.then(() => upload(chunk)).catch((error: Error) => {
      // a missing chunk would leave a hole in the file, so stop rather than keep appending
      void stopRecording()
      set({ status: 'error', attemptId, message: `Recording stopped: ${error.message}` })
    })
  }
  active.onstop = () => stream.getTracks().forEach((track) => track.stop())
  active.start(CHUNK_MS)
  recorder = active
  set({ status: 'recording', attemptId })
}

async function upload({ attemptId, session, seq, data }: { attemptId: number; session: string; seq: number; data: Blob }) {
  const params = new URLSearchParams({ session_id: session, seq: String(seq), mime: MIME! })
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
  if (!active) return uploads
  return new Promise((resolve) => {
    // the final dataavailable fires before stop, so its upload is already queued
    active.addEventListener('stop', () => resolve(uploads.then(() => set({ status: 'idle' }))), { once: true })
    active.stop()
  })
}

// Leaving mid-recording ends it; ask first.
window.addEventListener('beforeunload', (event) => {
  if (recorder) event.preventDefault()
})
