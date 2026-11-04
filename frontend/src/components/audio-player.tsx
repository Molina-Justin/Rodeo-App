import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { formatClock } from '../lib/time'
import { cn } from '../lib/utils'
import { Button } from './ui/button'
import { PauseIcon, PlayIcon } from './ui/icons'

const BARS = 96

/** A recording as its waveform: play or pause, then click, drag or use the arrow keys to seek. */
export function AudioPlayer({ src, duration: knownDuration }: { src: string; duration: number | null }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [peaks, setPeaks] = useState<number[] | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(knownDuration ?? 0)

  useEffect(() => {
    let current = true
    // bars stay flat if the browser can't decode it; playback still works
    peaksOf(src).then((next) => current && setPeaks(next), () => {})
    return () => {
      current = false
    }
  }, [src])

  function seek(seconds: number) {
    if (!audio.current || !duration) return
    audio.current.currentTime = Math.min(Math.max(seconds, 0), duration)
    setTime(audio.current.currentTime)
  }
  function seekTo(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    seek(((event.clientX - box.left) / box.width) * duration)
  }

  const progress = duration ? time / duration : 0
  return (
    <div className="flex items-center gap-3 rounded-lg border border-hairline bg-surface-1 py-2 pr-3 pl-1.5">
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <Button
        variant="ghost"
        size="icon"
        aria-label={playing ? 'Pause' : 'Play'}
        onClick={() => (playing ? audio.current?.pause() : void audio.current?.play())}
        className="text-ink"
      >
        {playing ? <PauseIcon /> : <PlayIcon />}
      </Button>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(time)}
        aria-valuetext={`${formatClock(time)} of ${formatClock(duration)}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          seekTo(e)
        }}
        onPointerMove={(e) => e.buttons === 1 && seekTo(e)}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
          e.preventDefault()
          seek(time + (e.key === 'ArrowRight' ? 5 : -5))
        }}
        className="flex h-10 min-w-0 flex-1 cursor-pointer touch-none items-center gap-px rounded-sm"
      >
        {(peaks ?? Array<number>(BARS).fill(0)).map((peak, i) => (
          <span
            key={i}
            className={cn('flex-1 rounded-full', (i + 0.5) / BARS <= progress ? 'bg-primary' : 'bg-hairline-strong')}
            style={{ height: `${Math.max(10, peak * 100)}%` }}
          />
        ))}
      </div>
      <span className="shrink-0 text-caption text-ink-subtle tabular-nums">
        {formatClock(time)} / {formatClock(duration)}
      </span>
    </div>
  )
}

/** The loudest sample in each of BARS slices, scaled so the loudest bar is full height. */
async function peaksOf(src: string) {
  const data = await fetch(src).then((response) => response.arrayBuffer())
  // decoded at 8 kHz: plenty for a picture, and light on memory for long recordings
  const samples = (await new OfflineAudioContext(1, 1, 8000).decodeAudioData(data)).getChannelData(0)
  const size = Math.max(1, Math.floor(samples.length / BARS))
  const peaks = Array.from({ length: BARS }, (_, bar) => {
    let peak = 0
    for (let i = bar * size; i < Math.min((bar + 1) * size, samples.length); i++) peak = Math.max(peak, Math.abs(samples[i]))
    return peak
  })
  const loudest = Math.max(...peaks) || 1
  return peaks.map((peak) => peak / loudest)
}
