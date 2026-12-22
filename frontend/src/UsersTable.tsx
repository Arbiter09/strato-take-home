import { type ReactNode, useState } from 'react'
import type { UsersResponse } from './api'
import { formatDate } from './format'
import { nextSort, type Sort, type SortKey, sortUsers } from './users'

type Column = { key: SortKey; label: string; numeric?: boolean }

const COLUMNS: Column[] = [
  { key: 'name', label: 'Human User' },
  { key: 'createDate', label: 'Create Date' },
  { key: 'passwordChangedDate', label: 'Password Changed Date' },
  { key: 'daysSincePasswordChange', label: 'Days since change', numeric: true },
  { key: 'lastAccessDate', label: 'Last Access Date' },
  { key: 'daysSinceLastAccess', label: 'Days since access', numeric: true },
  { key: 'mfaEnabled', label: 'MFA' },
]

// Keeps the names in view while the rest of the table scrolls sideways on a
// narrow screen.
const PINNED = 'sticky left-0 z-10 bg-white'

export function UsersTable({ users, asOf, policy }: UsersResponse) {
  // null is the order the API sent, which is the order of the assignment.
  const [sort, setSort] = useState<Sort | null>(null)

  return (
    <TableFrame sort={sort} onSort={(key) => setSort(nextSort(sort, key))}>
      {users.length === 0 && (
        <tr>
          <td colSpan={COLUMNS.length} className="px-4 py-10 text-center text-stone-600">
            No users match these filters.
          </td>
        </tr>
      )}
      {sortUsers(users, sort).map((user) => (
        <tr key={user.id} className="group hover:bg-stone-50">
          <th
            scope="row"
            className={`${PINNED} px-4 py-3 text-left align-top font-medium whitespace-nowrap group-hover:bg-stone-50 ${
              user.passwordStale || user.accessStale ? 'shadow-[inset_4px_0_0_var(--color-amber-600)]' : ''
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
          <CountCell
            days={user.daysSincePasswordChange}
            pastLimit={user.passwordStale && `over ${policy.passwordMaxAgeDays} days`}
          />
          <DateCell
            date={user.lastAccessDate}
            asOf={asOf}
            beforeCreated={user.dateIssues.includes('last_access_before_created')}
          />
          <CountCell
            days={user.daysSinceLastAccess}
            pastLimit={user.accessStale && `${policy.accessStaleFromDays} days or more`}
          />
          <td className={`px-4 py-3 align-top ${user.mfaEnabled ? '' : 'font-semibold'}`}>{user.mfaEnabled ? 'Yes' : 'No'}</td>
        </tr>
      ))}
    </TableFrame>
  )
}

/** The real headings over grey rows, so nothing jumps when the data arrives. */
export function UsersTablePlaceholder() {
  return (
    <TableFrame>
      {Array.from({ length: 8 }, (_, row) => (
        <tr key={row} aria-hidden="true">
          {COLUMNS.map((column) => (
            <td key={column.key} className="px-4 py-3">
              <div className="rounded bg-stone-100">&nbsp;</div>
            </td>
          ))}
        </tr>
      ))}
    </TableFrame>
  )
}

type FrameProps = { sort?: Sort | null; onSort?: (key: SortKey) => void; children: ReactNode }

function TableFrame({ sort = null, onSort, children }: FrameProps) {
  return (
    // The scroll padding stops the pinned names from covering a heading that
    // has just been reached with the Tab key.
    <div className="scroll-pl-32 overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-xs">
      <table className="w-full text-sm">
        <caption className="sr-only">Password age, last access and MFA for each user</caption>
        <thead className="border-b border-stone-200 text-stone-600">
          <tr>
            {COLUMNS.map((column) => (
              <th
                key={column.key}
                scope="col"
                aria-sort={sort?.key === column.key ? sort.direction : undefined}
                className={`px-4 py-3 align-bottom font-medium ${column.numeric ? 'text-right' : 'text-left'} ${
                  column.key === 'name' ? PINNED : ''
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
        <tbody className="divide-y divide-stone-100">{children}</tbody>
      </table>
    </div>
  )
}

function SortButton({ column, sort, onClick }: { column: Column; sort: Sort | null; onClick: () => void }) {
  const direction = sort?.key === column.key ? sort.direction : null
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group/sort relative hover:text-stone-900 ${column.numeric ? 'text-right' : 'text-left'} ${
        direction ? 'text-stone-900' : ''
      }`}
    >
      {column.label}
      {/* Sits in the cell's padding, so it takes no width from the table. */}
      <svg
        viewBox="0 0 12 12"
        aria-hidden="true"
        className={`absolute bottom-1 size-3 fill-none stroke-current stroke-2 ${
          column.numeric ? 'right-full mr-0.5' : 'left-full ml-0.5'
        } ${direction ? '' : 'opacity-0 group-hover/sort:opacity-50 group-focus-visible/sort:opacity-50'} ${
          direction === 'ascending' ? 'rotate-180' : ''
        }`}
      >
        <path d="M6 1.5v9M2.5 7 6 10.5 9.5 7" />
      </svg>
    </button>
  )
}

/** A date, with a note under it when it cannot be right or has no day count. */
function DateCell({ date, asOf, beforeCreated }: { date: string; asOf: string; beforeCreated?: boolean }) {
  const note = beforeCreated ? 'Before create date' : date > asOf ? `After ${formatDate(asOf)}` : null
  return (
    <td className="px-4 py-3 align-top whitespace-nowrap text-stone-700">
      <time dateTime={date}>{formatDate(date)}</time>
      {note && <p className="text-xs text-stone-500">{note}</p>}
    </td>
  )
}

/**
 * A day count, marked when it is past its limit. The mark is a border and
 * hidden text as well as a colour, so it does not depend on seeing amber.
 */
function CountCell({ days, pastLimit }: { days: number | null; pastLimit: string | false }) {
  return (
    <td className="px-4 py-3 text-right align-top tabular-nums">
      {days === null ? (
        <span className="px-2">
          <span aria-hidden="true">–</span>
          <span className="sr-only">No count</span>
        </span>
      ) : pastLimit ? (
        <span className="rounded-md bg-amber-100 px-2 py-0.5 font-semibold text-amber-900 ring-1 ring-amber-600 ring-inset">
          {days}
          <span className="sr-only">, {pastLimit}</span>
        </span>
      ) : (
        <span className="px-2">{days}</span>
      )}
    </td>
  )
}
