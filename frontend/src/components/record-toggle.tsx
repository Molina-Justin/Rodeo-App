import { useState } from 'react'
import { useConfig } from '../api/config'
import { RECORD_KEY, recordsByDefault } from '../lib/recorder'
import { writeStorage } from '../lib/storage'
import { Button } from './ui/button'
import { MicIcon } from './ui/icons'
import { Tip } from './ui/tooltip'

/** Remembered choice: record audio automatically whenever an attempt starts. `iconOnly` drops the label for tight rows. */
export function RecordToggle({ iconOnly }: { iconOnly?: boolean }) {
  const [on, setOn] = useState(recordsByDefault)
  const demo = useConfig().data?.demo
  const hint = 'Record audio automatically when an attempt starts'
  const button = (
    <Button
      variant="ghost"
      size={iconOnly ? 'icon' : undefined}
      aria-pressed={on}
      aria-label={iconOnly ? 'Record audio' : undefined}
      title={iconOnly ? undefined : hint}
      onClick={() => {
        setOn(!on)
        writeStorage(RECORD_KEY, on ? null : 'on')
      }}
      className="aria-pressed:bg-surface-2 aria-pressed:text-ink"
    >
      <span className={on ? 'text-primary' : undefined}>
        <MicIcon />
      </span>
      {!iconOnly && 'Record audio'}
    </Button>
  )
  if (demo) return null // the demo takes no recordings
  return iconOnly ? <Tip label={hint}>{button}</Tip> : button
}
