import { Check, ClockAlert, KeyRound, type LucideIcon, ShieldOff } from 'lucide-react'
import type { User, UsersResponse } from './api'
import type { Filters } from './users'

const TONES = {
  past: { icon: 'bg-past-tint text-past', bar: 'bg-past-fill' },
  risk: { icon: 'bg-risk-tint text-risk', bar: 'bg-risk-fill' },
}

type Props = {
  data: UsersResponse
  filters: Filters
  onChange: (filters: Filters) => void
}

/** What needs attention across the whole list. Each card is also a filter. */
export function FilterCards({ data: { users, policy }, filters, onChange }: Props) {
  const count = (test: (user: User) => boolean) => users.filter(test).length
  return (
    <section aria-label="What needs attention" className="grid gap-3 sm:grid-cols-3 sm:gap-4">
      <FilterCard
        icon={KeyRound}
        tone="past"
        label={`Password over ${policy.passwordMaxAgeDays} days`}
        count={count((user) => user.passwordStale)}
        total={users.length}
        pressed={filters.passwordStale}
        onClick={() => onChange({ ...filters, passwordStale: !filters.passwordStale })}
      />
      <FilterCard
        icon={ClockAlert}
        tone="past"
        label={`No access in ${policy.accessStaleFromDays}+ days`}
        count={count((user) => user.accessStale)}
        total={users.length}
        pressed={filters.accessStale}
        onClick={() => onChange({ ...filters, accessStale: !filters.accessStale })}
      />
      <FilterCard
        icon={ShieldOff}
        tone="risk"
        label="No MFA"
        count={count((user) => !user.mfaEnabled)}
        total={users.length}
        pressed={filters.mfa === 'no'}
        onClick={() => onChange({ ...filters, mfa: filters.mfa === 'no' ? 'all' : 'no' })}
      />
    </section>
  )
}

type CardProps = {
  icon: LucideIcon
  tone: keyof typeof TONES
  label: string
  count: number
  total: number
  pressed: boolean
  onClick: () => void
}

// On a phone the count sits beside the icon, so three cards stay short enough to
// leave the table in view. From sm up it gets a line of its own.
const CARD_LAYOUT =
  "grid grid-cols-[auto_1fr_auto] items-center gap-x-3 [grid-template-areas:'icon_label_label''icon_count_action''bar_bar_bar'] sm:[grid-template-areas:'icon_label_label''count_count_action''bar_bar_bar']"

function FilterCard({ icon: Icon, tone, label, count, total, pressed, onClick }: CardProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`group ${CARD_LAYOUT} cursor-pointer rounded-2xl bg-surface p-4 text-left shadow-card ring-1 ring-line transition hover:-translate-y-0.5 hover:ring-soft/50 motion-reduce:transform-none aria-pressed:ring-2 aria-pressed:ring-accent sm:p-5`}
    >
      <span className={`grid size-9 place-items-center rounded-xl [grid-area:icon] ${TONES[tone].icon}`}>
        <Icon className="size-4.5" aria-hidden="true" />
      </span>
      <span className="text-sm font-medium text-soft [grid-area:label]">{label}</span>{' '}
      <span className="text-sm text-soft [grid-area:count] sm:mt-3">
        <span className="mr-0.5 text-lg font-semibold tracking-tight text-ink sm:mr-1 sm:text-3xl">{count}</span> of{' '}
        {total} users
      </span>{' '}
      <span className="flex items-center gap-1 text-xs font-medium text-soft [grid-area:action] group-hover:text-accent group-aria-pressed:text-accent sm:mt-5">
        {pressed && <Check className="size-3.5" aria-hidden="true" />}
        {pressed ? 'Filter on' : 'Filter by this'}
      </span>
      <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-line [grid-area:bar] forced-color-adjust-none" aria-hidden="true">
        <span
          className={`block h-full rounded-full ${TONES[tone].bar}`}
          style={{ width: `${(count / Math.max(total, 1)) * 100}%` }}
        />
      </span>
    </button>
  )
}

/** Holds the space while the users load. */
export function FilterCardsPlaceholder() {
  return (
    <div className="grid gap-3 sm:grid-cols-3 sm:gap-4" aria-hidden="true">
      {['password', 'access', 'mfa'].map((card) => (
        <div key={card} className="h-25 rounded-2xl bg-surface p-4 shadow-card ring-1 ring-line sm:h-34 sm:p-5">
          <div className="size-9 rounded-xl bg-line motion-safe:animate-pulse" />
        </div>
      ))}
    </div>
  )
}
