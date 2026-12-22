/** The body of GET /api/users. The field names match the Go structs. */
export type UsersResponse = {
  /** The day every count was worked out for, as YYYY-MM-DD. */
  asOf: string
  policy: { passwordMaxAgeDays: number; accessStaleFromDays: number }
  users: User[]
}

export type User = {
  id: number
  name: string
  createDate: string
  passwordChangedDate: string
  lastAccessDate: string
  mfaEnabled: boolean
  /** null when the password change is later than asOf. */
  daysSincePasswordChange: number | null
  passwordStale: boolean
  /** null when the last access is later than asOf. */
  daysSinceLastAccess: number | null
  accessStale: boolean
  dateIssues: DateIssue[]
}

export type DateIssue = 'password_changed_before_created' | 'last_access_before_created'

/** The API answered, but with an error status. */
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const TIMEOUT_MS = 10_000

/** Loads the users, counted to asOf or, when it is null, to today. */
export async function fetchUsers(asOf: string | null, signal: AbortSignal): Promise<UsersResponse> {
  const query = asOf === null ? '' : `?${new URLSearchParams({ asOf })}`
  const response = await fetch(`/api/users${query}`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
  }).catch(unreachable)
  // A body that is not JSON is dealt with below. Any other failure here means
  // the connection was lost halfway.
  const body = await response.json().catch((error) => (error instanceof SyntaxError ? null : unreachable()))

  if (!response.ok) {
    throw new ApiError(response.status, body?.error ?? describeStatus(response.status))
  }
  // A routing mistake can answer 200 with a web page instead of the list.
  if (!Array.isArray(body?.users)) {
    throw new Error('The API did not send a list of users.')
  }
  return body
}

function unreachable(): never {
  // Browsers word this differently, and none of them for a reader.
  throw new Error('The API could not be reached.')
}

function describeStatus(status: number): string {
  // Vite's proxy answers 502 when only the frontend has been started.
  if (import.meta.env.DEV && status === 502) {
    return 'The Go API is not answering. Is it running?'
  }
  return `The API answered with status ${status}.`
}
