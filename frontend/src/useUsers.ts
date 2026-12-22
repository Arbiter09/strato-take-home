import { useQuery } from '@tanstack/react-query'
import { fetchUsers } from './api'

const REFRESH_MS = 60_000

/**
 * Loads the users and keeps the counts live.
 *
 * The page asks again every minute while its tab is visible, and as soon as the
 * tab becomes visible again. An open tab therefore moves on shortly after
 * midnight UTC without relying on the browser's clock, and a refresh that
 * failed is made good by the next one.
 */
export function useUsers(asOf: string | null) {
  return useQuery({
    queryKey: ['users', asOf],
    queryFn: ({ signal }) => fetchUsers(asOf, signal),
    // Counts to a fixed date never change, so they are asked for only once.
    refetchOnWindowFocus: asOf === null,
    // After a failed first load the page waits for "Try again", since each new
    // attempt would clear the message.
    refetchInterval: (query) => (asOf === null && query.state.data ? REFRESH_MS : false),
  })
}
