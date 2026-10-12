import { useState } from 'react'
import { RECORD_KEY, recordsByDefault } from '../lib/recorder'
import { writeStorage } from '../lib/storage'

/** Remembered choice: record audio automatically whenever an attempt starts. */
export function RecordToggle() {
  const [on, setOn] = useState(recordsByDefault)
  return (
    <label className="flex cursor-pointer items-center gap-2 px-1 text-label whitespace-nowrap text-ink-subtle select-none hover:text-ink">
      <input
        type="checkbox"
        checked={on}
        onChange={(event) => {
          setOn(event.target.checked)
          writeStorage(RECORD_KEY, event.target.checked ? 'on' : null)
        }}
        className="size-3.5 accent-primary"
      />
      Record audio
    </label>
  )
}
