import { useState } from 'react'
import { RECORD_KEY, recordsByDefault } from '../lib/recorder'
import { writeStorage } from '../lib/storage'
import { Button } from './ui/button'
import { MicIcon } from './ui/icons'

/** Remembered choice: record audio automatically whenever an attempt starts. */
export function RecordToggle() {
  const [on, setOn] = useState(recordsByDefault)
  return (
    <Button
      variant="ghost"
      aria-pressed={on}
      title="Record audio automatically when an attempt starts"
      onClick={() => {
        setOn(!on)
        writeStorage(RECORD_KEY, on ? null : 'on')
      }}
      className="aria-pressed:bg-surface-2 aria-pressed:text-ink"
    >
      <span className={on ? 'text-primary' : undefined}>
        <MicIcon />
      </span>
      Record audio
    </Button>
  )
}
