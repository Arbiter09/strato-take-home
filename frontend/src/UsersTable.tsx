import { ArrowDown, ArrowUp, ChevronsUpDown, ShieldCheck, ShieldOff } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import type { UsersResponse } from './api'
import { DayCount } from './DayCount'
import { formatDate } from './format'
import { type Filters, filterUsers, NO_FILTERS, nextSort, type Sort, type SortKey, sortUsers } from './users'

type Column = { key: SortKey; label: string }

const COLUMNS: Column[] = [
  { key: 'name', label: 'Human User' },
  { key: 'createDate', label: 'Create Date' },
  { key: 'passwordChangedDate', label: 'Password Changed Date' },
  { key: 'daysSincePasswordChange', label: 'Days since change' },
  { key: 'lastAccessDate', label: 'Last Access Date' },
  { key: 'daysSinceLastAccess', label: 'Days since access' },
  { key: 'mfaEnabled', label: 'MFA' },
]

// Keeps the names in view while the rest of the table scrolls sideways on a
// narrow screen.
const PINNED = 'sticky left-0 z-10'

type Props = {
  data: UsersResponse
  filters: Filters
  onFilter: (filters: Filters) => void
}

export function UsersTable({ data: { users, asOf, policy }, filters, onFilter }: Props) {
  // null is the order the API sent, which is the order of the assignment.
  const [sort, setSort] = useState<Sort | null>(null)
  const shown = sortUsers(filterUsers(users, filters), sort)

  // Measured over everyone, so the bars keep their length as filters change.
  const longest = (key: 'daysSincePasswordChange' | 'daysSinceLastAccess') =>
    Math.max(1, ...users.map((user) => user[key] ?? 0))
  const longestChange = longest('daysSincePasswordChange')
  const longestAccess = longest('daysSinceLastAccess')

  return (
    <Panel
      toolbar={<Toolbar users={users} shown={shown.length} filters={filters} onFilter={onFilter} />}
      sort={sort}
      onSort={(key) => setSort(nextSort(sort, key))}
    >
      {shown.length === 0 && (
        <tr>
          <td colSpan={COLUMNS.length} className="px-4 py-16 text-center text-soft">
            No users match these filters.
          </td>
        </tr>
      )}
      {shown.map((user) => (
        <tr key={user.id} className="group align-top transition-colors hover:bg-raised">
          <th
            scope="row"
            className={`${PINNED} bg-surface px-4 py-3 text-left font-medium whitespace-nowrap transition-colors group-hover:bg-raised ${
              user.passwordStale || user.accessStale ? 'shadow-[inset_3px_0_0_var(--color-past-fill)]' : ''
            }`}
          >
            {user.name}
          </th>
          <DateCell date={user.createDate} asOf={asOf} />
          <DateCell
            date={user.passwordChangedDate}
            asOf={asOf}
            beforeCreated={user.dateIssues.includes('password_changed_before_created')}
          />
          <td className="px-4 py-3">
            <DayCount
              days={user.daysSincePasswordChange}
              limit={policy.passwordMaxAgeDays}
              pastLimit={user.passwordStale && `over ${policy.passwordMaxAgeDays} days`}
              longest={longestChange}
            />
          </td>
          <DateCell
            date={user.lastAccessDate}
            asOf={asOf}
            beforeCreated={user.dateIssues.includes('last_access_before_created')}
          />
          <td className="px-4 py-3">
            <DayCount
              days={user.daysSinceLastAccess}
              limit={policy.accessStaleFromDays}
              pastLimit={user.accessStale && `${policy.accessStaleFromDays} days or more`}
              longest={longestAccess}
            />
          </td>
          <td className="px-4 py-3">
            <MfaBadge enabled={user.mfaEnabled} />
          </td>
        </tr>
      ))}
    </Panel>
  )
}

/** The real headings over grey rows, so nothing jumps when the data arrives. */
export function UsersTablePlaceholder() {
  return (
    <Panel toolbar={<div className="h-9" />}>
      {Array.from({ length: 8 }, (_, row) => (
        <tr key={row} aria-hidden="true">
          {COLUMNS.map((column) => (
            <td key={column.key} className="px-4 py-3">
              <div className="rounded-md bg-line motion-safe:animate-pulse">&nbsp;</div>
            </td>
          ))}
        </tr>
      ))}
    </Panel>
  )
}

type PanelProps = {
  toolbar: ReactNode
  sort?: Sort | null
  onSort?: (key: SortKey) => void
  children: ReactNode
}

function Panel({ toolbar, sort = null, onSort, children }: PanelProps) {
  return (
    <div className="overflow-hidden rounded-2xl bg-surface shadow-card ring-1 ring-line">
      <div className="px-4 py-3">{toolbar}</div>
      {/* The scroll padding stops the pinned names from covering a heading that
          has just been reached with the Tab key. */}
      <div className="scroll-pl-36 overflow-x-auto border-y border-line">
        <table className="w-full text-sm">
          <caption className="sr-only">Password age, last access and MFA for each user</caption>
          <thead className="border-b border-line bg-raised text-xs text-soft">
            <tr>
              {COLUMNS.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={sort?.key === column.key ? sort.direction : undefined}
                  className={`px-4 py-2.5 text-left align-bottom font-medium ${
                    column.key === 'name' ? `${PINNED} bg-raised` : ''
                  }`}
                >
                  {onSort ? (
                    <SortButton column={column} sort={sort} onClick={() => onSort(column.key)} />
                  ) : (
                    column.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">{children}</tbody>
        </table>
      </div>
      <p className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 py-3 text-xs text-soft">
        <LegendItem colour="bg-within">Days within the limit</LegendItem>
        <LegendItem colour="bg-past-fill">Days past the limit</LegendItem>
      </p>
    </div>
  )
}

function LegendItem({ colour, children }: { colour: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2">
      <span className={`h-1 w-5 rounded-full ${colour}`} aria-hidden="true" />
      {children}
    </span>
  )
}

type ToolbarProps = {
  /** Everyone, so the totals do not move as filters change. */
  users: UsersResponse['users']
  shown: number
  filters: Filters
  onFilter: (filters: Filters) => void
}

function Toolbar({ users, shown, filters, onFilter }: ToolbarProps) {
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
      <fieldset className="flex items-center gap-3">
        <legend className="float-left mr-3 py-1.5 font-medium">MFA</legend>
        <div className="flex rounded-lg bg-raised p-1 ring-1 ring-line ring-inset">
          {options.map((option) => (
            <label
              key={option.value}
              className="cursor-pointer rounded-md px-3 py-1 text-soft transition-colors hover:text-ink has-checked:bg-surface has-checked:font-medium has-checked:text-ink has-checked:shadow-sm has-checked:ring-1 has-checked:ring-line has-focus-visible:outline-2 has-focus-visible:outline-accent"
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

function SortButton({ column, sort, onClick }: { column: Column; sort: Sort | null; onClick: () => void }) {
  const direction = sort?.key === column.key ? sort.direction : null
  const Icon = direction === 'ascending' ? ArrowUp : direction === 'descending' ? ArrowDown : ChevronsUpDown
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex cursor-pointer items-end gap-1 text-left hover:text-ink ${direction ? 'text-ink' : ''}`}
    >
      {column.label}
      <Icon className={`mb-px size-3.5 shrink-0 ${direction ? 'text-accent' : 'opacity-60'}`} aria-hidden="true" />
    </button>
  )
}

/** A date, with a note under it when it cannot be right or has no day count. */
function DateCell({ date, asOf, beforeCreated }: { date: string; asOf: string; beforeCreated?: boolean }) {
  const note = beforeCreated ? 'Before create date' : date > asOf ? `After ${formatDate(asOf)}` : null
  return (
    <td className="px-4 py-3 whitespace-nowrap">
      <time dateTime={date}>{formatDate(date)}</time>
      {note && <p className="mt-0.5 text-xs text-soft">{note}</p>}
    </td>
  )
}

function MfaBadge({ enabled }: { enabled: boolean }) {
  const Icon = enabled ? ShieldCheck : ShieldOff
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${
        enabled ? 'bg-ok-tint text-ok' : 'bg-risk-tint text-risk'
      }`}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {enabled ? 'Yes' : 'No'}
    </span>
  )
}
