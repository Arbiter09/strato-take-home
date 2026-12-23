type Props = {
  days: number | null
  /** The last day still within the limit. The bar changes colour after it. */
  limit: number
  /** Says how the limit was passed, or false when it was not. */
  pastLimit: string | false
  /** The longest count in the column, which fills the whole bar. */
  longest: number
}

/**
 * A day count with a bar beside it, or under it where space is short. The part of the bar past the limit is
 * amber, so users can still be told apart when every one of them is flagged.
 * The bold number and hidden text say the same without relying on colour.
 */
export function DayCount({ days, limit, pastLimit, longest }: Props) {
  const width = (part: number) => ({ width: `${(part / longest) * 100}%` })
  return (
    <div className="flex flex-col gap-1.5 tabular-nums lg:flex-row lg:items-center lg:gap-2.5">
      <span className="w-12 shrink-0 text-right">
        {days === null ? (
          <>
            <span aria-hidden="true" className="px-1.5 text-soft">
              –
            </span>
            <span className="sr-only">No count</span>
          </>
        ) : pastLimit ? (
          <span className="rounded-md bg-past-tint px-1.5 py-0.5 font-semibold whitespace-nowrap text-past forced-colors:border">
            {days}
            <span className="sr-only">, {pastLimit}</span>
          </span>
        ) : (
          <span className="px-1.5">{days}</span>
        )}
      </span>
      {days !== null && (
        <span className="flex h-1.5 w-16 gap-0.5 forced-color-adjust-none xl:w-20" aria-hidden="true">
          <span className="min-w-1 rounded-full bg-within" style={width(Math.min(days, limit))} />
          {days > limit && <span className="min-w-1 rounded-full bg-past-fill" style={width(days - limit)} />}
        </span>
      )}
    </div>
  )
}
