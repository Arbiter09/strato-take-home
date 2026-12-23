import { useEffect, useRef } from 'react'

const SHORTCUTS = [
  { label: 'Today', asOf: null },
  // The day the assignment's own table was counted to.
  { label: 'Assignment’s table', asOf: '2025-05-18' },
]

// The keys that change the date in the field one part at a time.
const EDITING_KEY = /^(\d|ArrowUp|ArrowDown|Backspace|Delete)$/

type Props = {
  /** The day to show, as YYYY-MM-DD. Empty until the API has said what today is. */
  day: string
  /** The day fixed in the address, or null when the page follows today. */
  asOf: string | null
  /** The first day that can be picked. */
  earliest: string | undefined
  onPick: (asOf: string | null) => void
}

/**
 * The browser's own calendar, with two shortcuts under it.
 *
 * A day picked in the calendar counts at once. A typed one counts when it is
 * finished, with Enter or by leaving the field, because on the way to November
 * the month reads January.
 */
export function DatePicker({ day, asOf, earliest, onPick }: Props) {
  const fieldRef = useRef<HTMLInputElement>(null)
  const typing = useRef(false)

  // The browser holds the text of the field, not React. A half-typed date has
  // no value, and React would answer that by putting the old date back.
  useEffect(() => {
    if (fieldRef.current!.value !== day) fieldRef.current!.value = day
  }, [day])

  function pick(field: HTMLInputElement) {
    // Leaving the field as it was must not turn today into a fixed date.
    if (field.value !== day) onPick(field.value)
  }

  return (
    <div className="shrink-0 text-sm sm:w-64">
      <label htmlFor="as-of" className="mb-2 block font-medium">
        Count days to
      </label>
      <input
        ref={fieldRef}
        id="as-of"
        type="date"
        required
        min={earliest}
        max="9999-12-31" // Without it, Chrome waits for a six-digit year.
        defaultValue={day}
        onClick={(event) => {
          typing.current = false
          // Chrome only opens the calendar from its small icon.
          event.currentTarget.showPicker?.()
        }}
        onKeyDown={(event) => {
          typing.current = EDITING_KEY.test(event.key) && !event.altKey
          // reportValidity also tells the user what is wrong with the date.
          if (event.key === 'Enter' && event.currentTarget.reportValidity()) pick(event.currentTarget)
        }}
        onChange={(event) => {
          if (!typing.current && event.currentTarget.validity.valid) pick(event.currentTarget)
        }}
        onBlur={(event) => {
          typing.current = false
          if (event.currentTarget.validity.valid) pick(event.currentTarget)
          else event.currentTarget.value = day
        }}
        // 16px on phones, because iPhones zoom in on fields with smaller text.
        className="block w-full cursor-pointer appearance-none rounded-xl bg-white/10 px-3 py-2 text-base font-medium tabular-nums ring-1 ring-white/15 transition-colors scheme-dark ring-inset hover:bg-white/15 focus-visible:outline-white sm:text-sm/6"
      />
      <div className="mt-2 flex gap-2">
        {SHORTCUTS.map((shortcut) => (
          <button
            key={shortcut.label}
            type="button"
            aria-pressed={asOf === shortcut.asOf}
            onClick={() => onPick(shortcut.asOf)}
            className="cursor-pointer rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-hero-soft transition-colors hover:text-white focus-visible:outline-white aria-pressed:bg-white aria-pressed:text-hero forced-colors:aria-pressed:border"
          >
            {shortcut.label}
          </button>
        ))}
      </div>
    </div>
  )
}
