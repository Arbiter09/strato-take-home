import { ArrowDown, ArrowUp, ChevronsUpDown, ShieldCheck, ShieldOff, TriangleAlert } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import type { UsersResponse } from './api'
import { DayCount } from './DayCount'
import { formatDate } from './format'
import { Toolbar } from './Toolbar'
import { type Filters, filterUsers, nextSort, type Sort, type SortKey, sortUsers } from './users'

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

// Tighter on small screens, so that the first day count shows on a phone and
// all seven columns fit on a tablet.
const CELL = 'px-2 first:pl-4 sm:px-3 lg:px-4'

// Keeps the names in view while the rest of the table scrolls sideways on a
// narrow screen, with a thin line where the other columns slide under them.
const PINNED =
  'sticky left-0 z-10 after:absolute after:inset-y-0 after:right-0 after:w-px after:bg-line md:after:hidden'

type Props = {
  data: UsersResponse
  filters: Filters
  onFilter: (filters: Filters) => void
}

export function UsersTable({ data: { users, asOf, policy }, filters, onFilter }: Props) {
  // null is the order the API sent. It keeps the assignment's users in their
  // own order.
  const [sort, setSort] = useState<Sort | null>(null)
  const shown = sortUsers(filterUsers(users, filters), sort)

  // Measured over everyone, so the bars keep their length as filters change.
  const longest = (key: 'daysSincePasswordChange' | 'daysSinceLastAccess') =>
    Math.max(1, ...users.map((user) => user[key] ?? 0))
  const longestChange = longest('daysSincePasswordChange')
  const longestAccess = longest('daysSinceLastAccess')

  return (
    <Panel
      toolbar={<Toolbar shown={shown.length} total={users.length} filters={filters} onFilter={onFilter} />}
      sort={sort}
      onSort={(key) => setSort(nextSort(sort, key))}
    >
      {shown.length === 0 && (
        <tr>
          <td colSpan={COLUMNS.length} className="px-4 py-16 text-soft sm:text-center">
            {users.length === 0 ? 'There are no users.' : 'No users match these filters.'}
          </td>
        </tr>
      )}
      {shown.map((user) => (
        <tr key={user.id} className="group align-top transition-colors hover:bg-raised">
          <th
            scope="row"
            className={`${PINNED} ${CELL} bg-surface py-3 text-left font-medium whitespace-nowrap transition-colors group-hover:bg-raised ${
              user.passwordStale || user.accessStale ? 'shadow-[inset_3px_0_0_var(--color-past-fill)]' : ''
            }`}
          >
            <span className="block w-max max-w-28 wrap-anywhere whitespace-normal sm:max-w-none">{user.name}</span>
          </th>
          <DateCell date={user.createDate} asOf={asOf} />
          <DateCell
            date={user.passwordChangedDate}
            asOf={asOf}
            beforeCreated={user.dateIssues.includes('password_changed_before_created')}
          />
          <td className={`${CELL} py-3`}>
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
          <td className={`${CELL} py-3`}>
            <DayCount
              days={user.daysSinceLastAccess}
              limit={policy.accessStaleFromDays - 1}
              pastLimit={user.accessStale && `${policy.accessStaleFromDays} days or more`}
              longest={longestAccess}
            />
          </td>
          <td className={`${CELL} py-3`}>
            <MfaBadge enabled={user.mfaEnabled} />
          </td>
        </tr>
      ))}
    </Panel>
  )
}

/** The real headings over grey rows, shown while the users load. */
export function UsersTablePlaceholder() {
  return (
    <Panel toolbar={<div className="h-5" />}>
      {Array.from({ length: 8 }, (_, row) => (
        <tr key={row} aria-hidden="true">
          {COLUMNS.map((column) => (
            <td key={column.key} className={`${CELL} py-3`}>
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
    <div className="panel overflow-hidden">
      <div className="px-4 py-3">{toolbar}</div>
      {/* "relative" keeps the hidden text for screen readers inside this box.
          Without it, that text makes the whole page scroll sideways on a phone.
          The scroll padding keeps headings reached with the Tab key clear of the
          pinned names. */}
      <div className="relative scroll-pl-36 overflow-x-auto border-y border-line">
        <table className="w-full text-sm">
          <caption className="sr-only">Password age, last access and MFA for each user</caption>
          <thead className="border-b border-line bg-raised text-xs text-soft">
            <tr>
              {COLUMNS.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={sort?.key === column.key ? sort.direction : undefined}
                  className={`${CELL} py-2.5 text-left align-bottom font-medium ${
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
      <span className={`h-1 w-5 rounded-full forced-color-adjust-none ${colour}`} aria-hidden="true" />
      {children}
    </span>
  )
}

function SortButton({ column, sort, onClick }: { column: Column; sort: Sort | null; onClick: () => void }) {
  const direction = sort?.key === column.key ? sort.direction : null
  const Icon = direction === 'ascending' ? ArrowUp : direction === 'descending' ? ArrowDown : ChevronsUpDown
  return (
    // The after: classes extend the button into the padding around it, which
    // makes it easier to tap.
    <button
      type="button"
      onClick={onClick}
      onFocus={(event) => event.currentTarget.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })}
      className={`relative inline-flex cursor-pointer items-end gap-1 text-left after:absolute after:-inset-x-2 after:-inset-y-2.5 sm:after:-inset-x-3 lg:after:-inset-x-4 hover:text-ink ${
        direction ? 'text-ink' : ''
      }`}
    >
      {column.label}
      <Icon className={`mb-px size-3.5 shrink-0 ${direction ? 'text-accent' : 'opacity-60'}`} aria-hidden="true" />
    </button>
  )
}

/** A date, with a note under it when it has no day count. One that cannot be right is highlighted and says why. */
function DateCell({ date, asOf, beforeCreated }: { date: string; asOf: string; beforeCreated?: boolean }) {
  const time = <time dateTime={date}>{formatDate(date)}</time>
  return (
    <td className={`${CELL} py-3 whitespace-nowrap`}>
      {beforeCreated ? (
        // The negative margins draw the box into the padding around it. That
        // keeps the date in line with the others and the column no wider.
        <div className="-mx-1.5 -my-0.5 w-max rounded-md bg-conflict-tint px-1.5 py-0.5 text-conflict forced-colors:border">
          <p className="flex items-center gap-1 font-semibold">
            {time}
            <TriangleAlert className="size-3.5" aria-hidden="true" />
          </p>
          <p className="text-xs">Before create date</p>
        </div>
      ) : (
        time
      )}
      {date > asOf && <p className="mt-0.5 text-xs text-soft">After {formatDate(asOf)}</p>}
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
