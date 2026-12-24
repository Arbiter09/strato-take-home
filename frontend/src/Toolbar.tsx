import { useRef } from 'react'
import { type Filters, NO_FILTERS } from './users'

type Props = {
  shown: number
  total: number
  filters: Filters
  onFilter: (filters: Filters) => void
}

/** The bar above the table: how many users are left, and the way back to all of them. */
export function Toolbar({ shown, total, filters, onFilter }: Props) {
  const resultRef = useRef<HTMLOutputElement>(null)
  // Not the same as "some users are hidden": a filter can match everyone.
  const inUse = Object.values(filters).includes(true)

  function clear() {
    onFilter(NO_FILTERS)
    // The button is about to disappear. Without this, keyboard users would be
    // sent back to the top of the page.
    resultRef.current?.focus()
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      <output ref={resultRef} tabIndex={-1} className="text-soft">
        Showing {shown} of {total} users
      </output>
      {inUse && (
        <button
          type="button"
          onClick={clear}
          className="cursor-pointer font-medium text-accent underline-offset-2 hover:underline"
        >
          Clear filters
        </button>
      )}
    </div>
  )
}
