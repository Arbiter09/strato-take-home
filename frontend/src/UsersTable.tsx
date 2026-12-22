import type { User } from './api'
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

export function UsersTable({ users }: { users: User[] }) {
  return (
    <TableFrame>
      {users.map((user) => (
        <tr key={user.id} className="hover:bg-stone-50">
          <th scope="row" className="px-4 py-3 text-left font-medium whitespace-nowrap">
            {user.name}
          </th>
          <DateCell date={user.createDate} />
          <DateCell date={user.passwordChangedDate} />
          <CountCell days={user.daysSincePasswordChange} />
          <DateCell date={user.lastAccessDate} />
          <CountCell days={user.daysSinceLastAccess} />
          <td className="px-4 py-3">{user.mfaEnabled ? 'Yes' : 'No'}</td>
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

function TableFrame({ children }: { children: React.ReactNode }) {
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
                className={`px-4 py-3 font-medium whitespace-nowrap ${column.numeric ? 'text-right' : 'text-left'}`}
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

function DateCell({ date }: { date: string }) {
  return (
    <td className="px-4 py-3 whitespace-nowrap text-stone-700">
      <time dateTime={date}>{formatDate(date)}</time>
    </td>
  )
}

function CountCell({ days }: { days: number | null }) {
  return <td className="px-4 py-3 text-right tabular-nums">{days ?? '–'}</td>
}
