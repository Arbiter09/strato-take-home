import type { User } from './api'

/** One or two sentences about the whole list, for the top of the page. */
export function summarize(users: User[]): string[] {
  const flagged = users.filter((user) => user.passwordStale || user.accessStale)
  if (flagged.length === 0) return ['No user has an old password or lacks recent access.']

  const withoutMfa = flagged.filter((user) => !user.mfaEnabled).length
  if (flagged.length === 1) {
    return [
      `1 of ${users.length} users has an old password or no recent access.`,
      `That user has ${withoutMfa === 1 ? 'no ' : ''}MFA.`,
    ]
  }

  const everyoneHasBoth = users.every((user) => user.passwordStale && user.accessStale)
  return [
    everyoneHasBoth
      ? `All ${users.length} users have an old password and no recent access.`
      : `${flagged.length} of ${users.length} users have an old password or no recent access.`,
    withoutMfa === 0
      ? 'All of them have MFA.'
      : `${withoutMfa} of them ${withoutMfa === 1 ? 'has' : 'have'} no MFA.`,
  ]
}

/** The day the first account was created. There is nobody to count before it. */
export function firstCreateDate(users: User[]): string | undefined {
  // Dates written as YYYY-MM-DD sort by time as plain text.
  return users.map((user) => user.createDate).sort()[0]
}

export type Filters = {
  mfa: 'all' | 'yes' | 'no'
  passwordStale: boolean
  accessStale: boolean
}

export const NO_FILTERS: Filters = { mfa: 'all', passwordStale: false, accessStale: false }

/** Keeps the users that match every filter in use. */
export function filterUsers(users: User[], filters: Filters): User[] {
  return users.filter(
    (user) =>
      (filters.mfa === 'all' || user.mfaEnabled === (filters.mfa === 'yes')) &&
      (!filters.passwordStale || user.passwordStale) &&
      (!filters.accessStale || user.accessStale),
  )
}

export type SortKey = Exclude<keyof User, 'id' | 'passwordStale' | 'accessStale' | 'dateIssues'>
export type Sort = { key: SortKey; direction: 'ascending' | 'descending' }

/**
 * Returns the users in sorted order. Users with no value for the column come
 * last in both directions, and ties keep the order they came in.
 */
export function sortUsers(users: User[], sort: Sort | null): User[] {
  if (sort === null) return users
  const sign = sort.direction === 'ascending' ? 1 : -1
  return users.toSorted((a, b) => {
    const [x, y] = [a[sort.key], b[sort.key]]
    if (x === null || y === null) return Number(x === null) - Number(y === null)
    return sign * compare(x, y)
  })
}

function compare(x: string | number | boolean, y: string | number | boolean): number {
  // Numeric, so that a "Human10" would follow "Human9" and not "Human1".
  if (typeof x === 'string') return x.localeCompare(String(y), 'en', { numeric: true })
  return Number(x) - Number(y)
}

/**
 * The sort after a click on a heading: the most useful direction first, then
 * the other way, then back to the original order.
 */
export function nextSort(current: Sort | null, key: SortKey): Sort | null {
  // Longest first for the day counts. For dates, names and MFA, ascending
  // already puts the oldest, the first letter and "No" on top.
  const longestFirst = key === 'daysSincePasswordChange' || key === 'daysSinceLastAccess'
  const [first, second] = longestFirst
    ? (['descending', 'ascending'] as const)
    : (['ascending', 'descending'] as const)
  if (current?.key !== key) return { key, direction: first }
  return current.direction === first ? { key, direction: second } : null
}
