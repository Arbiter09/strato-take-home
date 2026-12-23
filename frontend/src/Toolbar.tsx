import { useRef } from 'react'
import type { User } from './api'
import { type Filters, NO_FILTERS } from './users'

type Props = {
  /** Everyone, so the totals do not move as filters change. */
  users: User[]
  shown: number
  filters: Filters
  onFilter: (filters: Filters) => void
}

/** The bar above the table: the MFA filter and how many users are left. */
export function Toolbar({ users, shown, filters, onFilter }: Props) {
  const resultRef = useRef<HTMLOutputElement>(null)
  // Not the same as "some users are hidden": a filter can match everyone.
  const inUse = filters.mfa !== 'all' || filters.passwordStale || filters.accessStale
  const withMfa = users.filter((user) => user.mfaEnabled).length
  const options = [
    { value: 'all', label: `All (${users.length})` },
    { value: 'yes', label: `Yes (${withMfa})` },
    { value: 'no', label: `No (${users.length - withMfa})` },
  ] as const

  function clear() {
    onFilter(NO_FILTERS)
    // The button is about to disappear. Without this, keyboard users would be
    // sent back to the top of the page.
    resultRef.current?.focus()
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-sm">
      <fieldset className="flex flex-wrap items-center gap-3">
        <legend className="float-left mr-3 py-1.5 font-medium">MFA</legend>
        <div className="flex rounded-lg bg-raised p-1 ring-1 ring-line ring-inset">
          {options.map((option) => (
            <label
              key={option.value}
              className="cursor-pointer rounded-md px-3 py-1 text-soft transition-colors hover:text-ink has-checked:bg-ink has-checked:font-medium has-checked:text-surface has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent forced-colors:has-checked:border"
            >
              <input
                type="radio"
                name="mfa"
                className="sr-only"
                checked={filters.mfa === option.value}
                onChange={() => onFilter({ ...filters, mfa: option.value })}
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex items-center gap-4">
        {inUse && (
          <button
            type="button"
            onClick={clear}
            className="cursor-pointer font-medium text-accent underline-offset-2 hover:underline"
          >
            Clear filters
          </button>
        )}
        <output ref={resultRef} tabIndex={-1} className="text-soft">
          Showing {shown} of {users.length} users
        </output>
      </div>
    </div>
  )
}
