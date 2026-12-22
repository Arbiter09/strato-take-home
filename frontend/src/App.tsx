import { useState } from 'react'
import { ApiError } from './api'
import { FilterBar } from './FilterBar'
import { formatDate } from './format'
import { filterUsers, NO_FILTERS, summarize } from './users'
import { UsersTable, UsersTablePlaceholder } from './UsersTable'
import { useUsers } from './useUsers'

// The day the assignment's own table was counted to.
const SAMPLE_TABLE_DATE = '2025-05-18'

const LINK = 'font-medium text-sky-700 underline underline-offset-2 hover:text-sky-900'

export function App() {
  // ?asOf=2025-05-18 in the page's own address counts to that day instead.
  const asOf = new URLSearchParams(window.location.search).get('asOf')
  const { data, error, refetch } = useUsers(asOf)
  const [filters, setFilters] = useState(NO_FILTERS)
  const shown = data ? filterUsers(data.users, filters) : []

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 text-stone-900 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">User access review</h1>
      {/* Data comes first: after a failed refresh there is an error, but the
          rows already on screen are still worth showing. */}
      {data ? (
        <>
          <p className="mt-2 text-lg">{summarize(data.users)}</p>
          <CountedTo date={data.asOf} fixed={asOf !== null} />
          {error && (
            <p role="alert" className="mb-4 rounded-lg border border-stone-300 bg-white px-4 py-3 text-sm">
              Could not refresh. These counts are for {formatDate(data.asOf)} (UTC).
            </p>
          )}
          <FilterBar
            users={data.users}
            policy={data.policy}
            filters={filters}
            onChange={setFilters}
            shown={shown.length}
          />
          <UsersTable users={shown} asOf={data.asOf} policy={data.policy} />
        </>
      ) : error ? (
        <LoadError error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <output className="mt-2 mb-6 block text-stone-600">Loading users…</output>
          <UsersTablePlaceholder />
        </>
      )}
      <footer className="mt-6 text-sm text-stone-600">
        Sample data from a take-home assignment.{' '}
        <a href="https://github.com/Arbiter09/strato-take-home" className={LINK}>
          Source code on GitHub
        </a>
      </footer>
    </main>
  )
}

/** Says which day the counts belong to. Plain links, so Back and sharing just work. */
function CountedTo({ date, fixed }: { date: string; fixed: boolean }) {
  if (fixed) {
    return (
      <p className="mt-3 mb-6 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950">
        Counted to {formatDate(date)} (UTC), not today. These are the current records, not a snapshot of that day.{' '}
        <a href="/" className={LINK}>
          Show today
        </a>
      </p>
    )
  }
  return (
    <p className="mt-1 mb-6 text-sm text-stone-600">
      Counted to {formatDate(date)} (UTC).{' '}
      <a href={`/?asOf=${SAMPLE_TABLE_DATE}`} className={LINK}>
        Compare with {formatDate(SAMPLE_TABLE_DATE)}
      </a>
      , the date the assignment’s table was counted to.
    </p>
  )
}

function LoadError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  // Asking again cannot help when the request itself was wrong.
  const badRequest = error instanceof ApiError && error.status === 400
  return (
    <div role="alert" className="mt-6 rounded-xl border border-stone-300 bg-white p-6">
      <h2 className="font-semibold">Could not load users</h2>
      <p className="mt-1 text-stone-600">{error.message}</p>
      <p className="mt-4">
        {badRequest ? (
          <a href="/" className={LINK}>
            Show today
          </a>
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-700"
          >
            Try again
          </button>
        )}
      </p>
    </div>
  )
}
