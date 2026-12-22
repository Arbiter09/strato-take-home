import type { ReactNode } from 'react'
import type { UsersResponse } from './api'
import { formatDate } from './format'

const COLUMNS = [
  { label: 'Human User' },
  { label: 'Create Date' },
  { label: 'Password Changed Date' },
  { label: 'Days since change', numeric: true },
  { label: 'Last Access Date' },
  { label: 'Days since access', numeric: true },
  { label: 'MFA' },
]

export function UsersTable({ users, asOf, policy }: UsersResponse) {
  return (
    <TableFrame>
      {users.length === 0 && (
        <tr>
          <td colSpan={COLUMNS.length} className="px-4 py-10 text-center text-stone-600">
            No users match these filters.
          </td>
        </tr>
      )}
      {users.map((user) => (
        <tr key={user.id} className="hover:bg-stone-50">
          <th
            scope="row"
            className={`px-4 py-3 text-left align-top font-medium whitespace-nowrap ${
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
            <td key={column.label} className="px-4 py-3">
              <div className="rounded bg-stone-100">&nbsp;</div>
            </td>
          ))}
        </tr>
      ))}
    </TableFrame>
  )
}

function TableFrame({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-xs">
      <table className="w-full text-sm">
        <caption className="sr-only">Password age, last access and MFA for each user</caption>
        <thead className="border-b border-stone-200 text-stone-600">
          <tr>
            {COLUMNS.map((column) => (
              <th
                key={column.label}
                scope="col"
                className={`px-4 py-3 align-bottom font-medium ${column.numeric ? 'text-right' : 'text-left'}`}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">{children}</tbody>
      </table>
    </div>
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
