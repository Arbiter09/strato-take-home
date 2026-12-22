import { type ReactNode, useRef } from 'react'
import type { User, UsersResponse } from './api'
import { type Filters, NO_FILTERS } from './users'

type Props = {
  /** Everyone, so the numbers in the labels do not move as filters change. */
  users: User[]
  policy: UsersResponse['policy']
  filters: Filters
  onChange: (filters: Filters) => void
  shown: number
}

/** The filters. Their labels carry the totals, so they double as a summary. */
export function FilterBar({ users, policy, filters, onChange, shown }: Props) {
  const resultRef = useRef<HTMLOutputElement>(null)
  // Not the same as "some users are hidden": a filter can match everyone.
  const inUse = filters.mfa !== 'all' || filters.passwordStale || filters.accessStale
  const withMfa = users.filter((user) => user.mfaEnabled).length
  const mfaOptions = [
    { value: 'all', label: `All (${users.length})` },
    { value: 'yes', label: `Yes (${withMfa})` },
    { value: 'no', label: `No (${users.length - withMfa})` },
  ] as const

  function clear() {
    onChange(NO_FILTERS)
    // The button is about to disappear. Without this, keyboard users would be
    // sent back to the top of the page.
    resultRef.current?.focus()
  }

  return (
    <div className="mb-4 flex flex-wrap items-end gap-x-8 gap-y-4 text-sm">
      <Group legend="MFA">
        <div className="flex rounded-lg bg-stone-200 p-0.5">
          {mfaOptions.map((option) => (
            <label
              key={option.value}
              className="cursor-pointer rounded-md px-3 py-1.5 has-checked:bg-white has-checked:font-medium has-checked:shadow-xs has-focus-visible:outline-2 has-focus-visible:outline-sky-700"
            >
              <input
                type="radio"
                name="mfa"
                className="sr-only"
                checked={filters.mfa === option.value}
                onChange={() => onChange({ ...filters, mfa: option.value })}
              />
              {option.label}
            </label>
          ))}
        </div>
      </Group>

      <Group
        legend={
          <>
            <span className="mr-1.5 inline-block size-3 rounded-sm bg-amber-100 ring-1 ring-amber-600 ring-inset" />
            Past a limit
          </>
        }
      >
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          <Checkbox
            label={`Password over ${policy.passwordMaxAgeDays} days (${users.filter((user) => user.passwordStale).length})`}
            checked={filters.passwordStale}
            onChange={(passwordStale) => onChange({ ...filters, passwordStale })}
          />
          <Checkbox
            label={`No access in ${policy.accessStaleFromDays}+ days (${users.filter((user) => user.accessStale).length})`}
            checked={filters.accessStale}
            onChange={(accessStale) => onChange({ ...filters, accessStale })}
          />
        </div>
      </Group>

      <div className="flex items-center gap-4 py-2 sm:ml-auto">
        {inUse && (
          <button
            type="button"
            onClick={clear}
            className="font-medium text-sky-700 underline underline-offset-2 hover:text-sky-900"
          >
            Clear filters
          </button>
        )}
        <output ref={resultRef} tabIndex={-1} className="text-stone-600">
          Showing {shown} of {users.length} users
        </output>
      </div>
    </div>
  )
}

function Group({ legend, children }: { legend: ReactNode; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-medium text-stone-600">{legend}</legend>
      {children}
    </fieldset>
  )
}

function Checkbox(props: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 py-2">
      <input
        type="checkbox"
        className="size-4 accent-stone-900"
        checked={props.checked}
        onChange={(event) => props.onChange(event.target.checked)}
      />
      {props.label}
    </label>
  )
}
