import { CodeXml, FlaskConical } from 'lucide-react'
import type { ReactNode } from 'react'

/** The dark band at the top, with the date picker beside its text. */
export function PageHeader({ picker, children }: { picker: ReactNode; children: ReactNode }) {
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
          {picker}
        </div>
      </div>
    </header>
  )
}
