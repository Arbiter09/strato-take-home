import type { DefaultOptions } from '@tanstack/react-query'
import { ApiError } from './api'

/** How every request behaves. In its own file so that the tests use it too. */
export const QUERY_DEFAULTS = {
  // Try once more, unless the API said the request itself was wrong.
  retry: (failures, error) => failures < 1 && !(error instanceof ApiError && error.status < 500),
  // By default React Query waits silently while the browser is offline. This
  // lets the page say that a refresh failed.
  networkMode: 'always',
} satisfies DefaultOptions['queries']
