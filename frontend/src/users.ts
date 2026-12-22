import type { User } from './api'

/** One sentence about the whole list, for the top of the page. */
export function summarize(users: User[]): string {
  const flagged = users.filter((user) => user.passwordStale || user.accessStale)
  if (flagged.length === 0) return 'No users are past a limit.'

  const everyonePastBoth = users.length > 1 && users.every((user) => user.passwordStale && user.accessStale)
  const opening = everyonePastBoth
    ? `All ${users.length} users are past both limits.`
    : `${flagged.length} of ${users.length} users ${flagged.length === 1 ? 'is' : 'are'} past a limit.`

  const withoutMfa = flagged.filter((user) => !user.mfaEnabled).length
  if (withoutMfa === 0) return `${opening} All of them have MFA.`
  return `${opening} ${withoutMfa} of them ${withoutMfa === 1 ? 'has' : 'have'} no MFA.`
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
