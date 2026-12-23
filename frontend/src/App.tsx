import { CalendarClock, CloudOff, RotateCw, TriangleAlert } from 'lucide-react'
import { useRef, useState } from 'react'
import { ApiError } from './api'
import { DatePicker } from './DatePicker'
import { FilterCards, FilterCardsPlaceholder } from './FilterCards'
import { formatDate } from './format'
import { PageHeader } from './PageHeader'
import { useAsOf } from './useAsOf'
import { firstCreateDate, NO_FILTERS, summarize } from './users'
import { UsersTable, UsersTablePlaceholder } from './UsersTable'
import { useUsers } from './useUsers'

export function App() {
  const [asOf, setAsOf] = useAsOf()
  const { data, error, refetch, isPlaceholderData } = useUsers(asOf)
  const [filters, setFilters] = useState(NO_FILTERS)
  const mainRef = useRef<HTMLElement>(null)

  function retry() {
    // The button is about to disappear, so keep keyboard users in place.
    mainRef.current?.focus()
    void refetch()
  }

  return (
    <>
      <PageHeader
        picker={
          <DatePicker
            day={asOf ?? data?.asOf ?? ''}
            asOf={asOf}
            earliest={data && firstCreateDate(data.users)}
            onPick={setAsOf}
          />
        }
      >
        {data ? (
          <>
            <p className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
              {summarize(data.users).map((sentence) => (
                <span key={sentence} className="block">
                  {sentence}{' '}
                </span>
              ))}
            </p>
            <CountedTo date={formatDate(data.asOf)} fixed={data.fixed} refreshing={!error} />
          </>
        ) : (
          !error && (
            // As tall as the text that replaces it, so the page does not jump.
            <output className="block min-h-33 text-2xl font-semibold tracking-tight sm:min-h-36 sm:text-3xl min-[69rem]:min-h-27">
              Loading users…
            </output>
          )
        )}
      </PageHeader>

      {/* Pulled up so that the cards overlap the dark band. */}
      <main
        ref={mainRef}
        tabIndex={-1}
        aria-busy={isPlaceholderData}
        // Dimmed while another day loads. The delay spares quick answers a flicker.
        className="mx-auto -mt-12 max-w-6xl space-y-4 px-4 pb-12 outline-none transition-opacity aria-busy:opacity-60 aria-busy:delay-150 sm:px-6"
      >
        {/* Data comes first: after a failed refresh there is an error, but the
            rows already on screen are still worth showing. */}
        {data ? (
          <>
            {error && (
              <p
                role="alert"
                className="panel flex items-center gap-3 px-4 py-3 text-sm"
              >
                <CloudOff className="size-4 shrink-0 text-risk" aria-hidden="true" />
                Could not refresh. These counts are for {formatDate(data.asOf)} (UTC).
              </p>
            )}
            <FilterCards data={data} filters={filters} onChange={setFilters} />
            <UsersTable data={data} filters={filters} onFilter={setFilters} />
          </>
        ) : error ? (
          <LoadError error={error} onRetry={retry} />
        ) : (
          <>
            <FilterCardsPlaceholder />
            <UsersTablePlaceholder />
          </>
        )}
      </main>
    </>
  )
}

/** Says which day the counts belong to, and whether they move with today. */
function CountedTo({ date, fixed, refreshing }: { date: string; fixed: boolean; refreshing: boolean }) {
  const badge =
    'inline-flex items-center gap-2 rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-white'
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-hero-soft">
      {fixed ? (
        <span className={badge}>
          <CalendarClock className="size-3.5" aria-hidden="true" />
          Fixed date
        </span>
      ) : (
        refreshing && (
          <span className={badge}>
            <span className="relative flex size-2" aria-hidden="true">
              <span className="absolute size-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-[ping_1s_cubic-bezier(0,0,0.2,1)_5]" />
              <span className="size-full rounded-full bg-emerald-400" />
            </span>
            Live
          </span>
        )
      )}
      <span>
        Days counted to {date} (UTC){fixed && '. Current records, without newer accounts.'}
      </span>
    </p>
  )
}

function LoadError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  // Asking again cannot help when the request itself was wrong.
  const badRequest = error instanceof ApiError && error.status === 400
  const action =
    'mt-6 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-surface hover:opacity-90'
  return (
    <div role="alert" className="panel px-6 py-14 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-risk-tint text-risk">
        <TriangleAlert className="size-6" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-lg font-semibold">Could not load users</h2>
      <p className="mx-auto mt-1 max-w-md text-balance text-soft">{error.message}</p>
      {badRequest ? (
        <a href="/" className={action}>
          Show today
        </a>
      ) : (
        <button type="button" onClick={onRetry} className={action}>
          <RotateCw className="size-4" aria-hidden="true" />
          Try again
        </button>
      )}
    </div>
  )
}
