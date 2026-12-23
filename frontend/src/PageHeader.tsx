import { CodeXml, FlaskConical } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatDate } from './format'

// The day the assignment's own table was counted to.
const SAMPLE_TABLE_DATE = '2025-05-18'

/** The dark band at the top. asOf is the date fixed in the address, if any. */
export function PageHeader({ asOf, children }: { asOf: string | null; children: ReactNode }) {
  return (
    <header className="bg-hero text-white">
      <div className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="flex h-14 items-center justify-between gap-4 border-b border-white/10 text-sm">
          <h1 className="flex items-center gap-2.5 font-semibold tracking-tight">
            <img src="/favicon.svg" alt="" className="size-7 rounded-lg ring-1 ring-white/15" />
            Identity hygiene
          </h1>
          <div className="flex items-center gap-4 text-hero-soft">
            <span className="hidden items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-white sm:flex">
              <FlaskConical className="size-3.5" aria-hidden="true" />
              Sample data
            </span>
            <a
              href="https://github.com/Arbiter09/strato-take-home"
              className="flex items-center gap-1.5 font-medium hover:text-white focus-visible:outline-white"
            >
              <CodeXml className="size-4" aria-hidden="true" />
              Source code
            </a>
          </div>
        </div>
        <div className="flex flex-col gap-6 pt-7 sm:pt-8 md:flex-row md:items-start md:justify-between">
          <div>{children}</div>
          <DateSwitch asOf={asOf} />
        </div>
      </div>
    </header>
  )
}

/** Plain links, so the Back button and sharing a view work without extra code. */
function DateSwitch({ asOf }: { asOf: string | null }) {
  const options = [
    { label: 'Today', href: '/', current: asOf === null },
    {
      label: formatDate(SAMPLE_TABLE_DATE),
      href: `/?asOf=${SAMPLE_TABLE_DATE}`,
      current: asOf === SAMPLE_TABLE_DATE,
    },
  ]
  return (
    <nav aria-label="Day to count to" className="shrink-0 text-sm sm:w-64">
      <p className="mb-2 font-medium">Count days to</p>
      <div className="grid grid-cols-2 rounded-xl bg-white/10 p-1 text-center ring-1 ring-white/10 ring-inset">
        {options.map((option) => (
          <a
            key={option.href}
            href={option.href}
            aria-current={option.current ? 'page' : undefined}
            className="rounded-lg px-3 py-2 font-medium text-hero-soft transition-colors hover:text-white focus-visible:outline-white aria-[current]:bg-white aria-[current]:text-hero aria-[current]:shadow-sm forced-colors:aria-[current]:border"
          >
            {option.label}
          </a>
        ))}
      </div>
      <p className="mt-2 text-xs text-hero-soft">The assignment’s table uses {formatDate(SAMPLE_TABLE_DATE)}.</p>
    </nav>
  )
}
