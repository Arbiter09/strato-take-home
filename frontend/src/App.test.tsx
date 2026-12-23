import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
// The response the Go tests check, so both sides agree on its shape.
import sampleFile from '../../backend/internal/api/testdata/users-2025-05-18.json'
import type { UsersResponse } from './api'
import { App } from './App'
import { QUERY_DEFAULTS } from './queryDefaults'

const sample = sampleFile as UsersResponse
const nextDay: UsersResponse = {
  ...sample,
  asOf: '2025-05-19',
  users: sample.users.map((user) => ({ ...user, daysSincePasswordChange: user.daysSincePasswordChange! + 1 })),
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

type Reply = () => Response | Promise<Response>
const ok = (body: UsersResponse) => () => Response.json(body)
const failure = (status: number, error?: string) => () => Response.json({ error }, { status })

/** Renders the page at an address. Requests get the replies in turn; the last one repeats. */
function renderApp({ address = '/', replies = [ok(sample)] as Reply[], retry = false } = {}) {
  window.history.replaceState(null, '', address)
  const queue = [...replies]
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
    (queue.length > 1 ? queue.shift()! : queue[0]!)(),
  )
  vi.stubGlobal('fetch', fetchMock)
  // Retrying takes a second, so tests leave it off unless it is the point.
  const queries = retry ? QUERY_DEFAULTS : { ...QUERY_DEFAULTS, retry: false }
  const client = new QueryClient({ defaultOptions: { queries } })
  render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  )
  return fetchMock
}

/** The body rows once loaded, each as the text of its cells. */
async function tableRows() {
  await screen.findByText(/^Showing \d+ of \d+ users$/)
  const [, body] = within(screen.getByRole('table')).getAllByRole('rowgroup')
  return within(body!)
    .getAllByRole('row')
    .map((row) => Array.from(row.children, (cell) => cell.textContent))
}

/** The day the page says its counts belong to. */
const countedTo = () => /Days counted to (.+?) \(UTC\)/.exec(document.body.textContent)?.[1]

describe('the table', () => {
  test('has the columns and rows of the assignment, in its order', async () => {
    renderApp()
    const rows = await tableRows()

    expect(screen.getAllByRole('columnheader').map((heading) => heading.textContent)).toEqual([
      'Human User',
      'Create Date',
      'Password Changed Date',
      'Days since change',
      'Last Access Date',
      'Days since access',
      'MFA',
    ])
    expect(rows.map((row) => row[0])).toEqual([
      'Foo Bar1',
      'Foo1 Bar1',
      'Foo2 Bar2',
      'Foo3 Bar3',
      'Foo Bar4',
      'Human1',
      'Human2',
      'Human3',
    ])
    expect(rows[0]).toEqual([
      'Foo Bar1',
      'Oct 1 2020',
      'Oct 1 2021',
      '1325, over 365 days',
      'Jan 4 2025',
      '134, 90 days or more',
      'Yes',
    ])
  })

  test('marks only the counts that are past their limit, and says so in words', async () => {
    renderApp()
    const counts = (await tableRows()).map(([name, , , change, , access]) => [name, change, access])

    expect(counts).toEqual([
      ['Foo Bar1', '1325, over 365 days', '134, 90 days or more'],
      ['Foo1 Bar1', '2064, over 365 days', '99, 90 days or more'],
      ['Foo2 Bar2', '1200, over 365 days', '95, 90 days or more'],
      ['Foo3 Bar3', '801, over 365 days', '1231, 90 days or more'],
      ['Foo Bar4', '1862, over 365 days', '957, 90 days or more'],
      ['Human1', '350', '135, 90 days or more'],
      ['Human2', '1000, over 365 days', '15'],
      ['Human3', '350', '–No count'],
    ])
  })

  test('shows who has MFA, and sums up the list above it', async () => {
    renderApp()
    expect((await tableRows()).map((row) => row[6])).toEqual(['Yes', 'No', 'No', 'Yes', 'No', 'Yes', 'No', 'Yes'])
    expect(screen.getByRole('banner').textContent).toContain(
      '7 of 8 users have an old password or no recent access. 4 of them have no MFA.',
    )
  })

  test('a count of exactly 90 days has an amber end on its bar', async () => {
    const users = [{ ...sample.users[0]!, daysSinceLastAccess: 90 }]
    renderApp({ replies: [ok({ ...sample, users })] })
    await tableRows()
    expect(screen.getByRole('table').querySelectorAll('td:nth-child(6) [style]')).toHaveLength(2)
  })

  test('explains dates that cannot be right or have no count', async () => {
    renderApp()
    const dates = (await tableRows()).map(([name, , changed, , accessed]) => [name, changed, accessed])

    expect(dates).toContainEqual(['Foo3 Bar3', 'Mar 9 2023', 'Jan 3 2022Before create date'])
    expect(dates).toContainEqual([
      'Human3',
      'Jun 2 2024Before create date',
      'May 23 2025After May 18 2025',
    ])
  })
})

test('a heading sorts the table and says which way', async () => {
  const user = userEvent.setup()
  renderApp()
  await tableRows()
  const heading = screen.getByRole('columnheader', { name: 'Days since access' })
  expect(heading.getAttribute('aria-sort')).toBeNull()

  // Reached and pressed with the keyboard, as a button should allow.
  within(heading).getByRole('button').focus()
  await user.keyboard('{Enter}')
  expect(heading.getAttribute('aria-sort')).toBe('descending')
  expect(screen.getAllByRole('columnheader').filter((other) => other.hasAttribute('aria-sort'))).toEqual([heading])
  expect((await tableRows()).map((row) => row[0]).slice(0, 2)).toEqual(['Foo3 Bar3', 'Foo Bar4'])

  await user.keyboard('{Enter}')
  expect(heading.getAttribute('aria-sort')).toBe('ascending')
  expect((await tableRows()).map((row) => row[0]).slice(0, 2)).toEqual(['Human2', 'Foo2 Bar2'])
})

describe('filters', () => {
  const names = async () => (await tableRows()).map((row) => row[0])
  const card = (name: RegExp) => screen.getByRole('button', { name })

  test('the cards count everyone they apply to', async () => {
    renderApp()
    await tableRows()
    expect(card(/^Password over 365 days/).textContent).toContain('6 of 8 users')
    expect(card(/^No access in 90\+ days/).textContent).toContain('6 of 8 users')
    expect(card(/^No MFA/).textContent).toContain('4 of 8 users')
  })

  test('narrow the table, say how many are left, and can be cleared', async () => {
    const user = userEvent.setup()
    renderApp()
    await tableRows()

    await user.click(screen.getByRole('radio', { name: 'Yes (4)' }))
    await user.click(card(/^No access in 90\+ days/))
    expect(await names()).toEqual(['Foo Bar1', 'Foo3 Bar3', 'Human1'])
    const result = screen.getByRole('status')
    expect(result.textContent).toBe('Showing 3 of 8 users')

    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await names()).toHaveLength(8)
    // The button is gone, so focus has to land somewhere sensible.
    expect(document.activeElement).toBe(result)
  })

  test('say so when nobody matches', async () => {
    const user = userEvent.setup()
    renderApp({ replies: [ok({ ...sample, users: sample.users.filter((u) => u.name === 'Foo Bar1') })] })
    await tableRows()
    await user.click(screen.getByRole('radio', { name: 'No (0)' }))
    expect(screen.getByRole('table').textContent).toContain('No users match these filters.')
  })

  test('are not blamed when the API has no users to send', async () => {
    renderApp({ replies: [ok({ ...sample, users: [] })] })
    await tableRows()
    expect(screen.getByRole('table').textContent).toContain('There are no users.')
  })

  test('can be cleared even when they happen to match everyone', async () => {
    const user = userEvent.setup()
    renderApp({ replies: [ok({ ...sample, users: sample.users.filter((u) => u.passwordStale) })] })
    await tableRows()
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()

    await user.click(card(/^Password over 365 days/))
    expect(card(/^Password over 365 days/).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('status').textContent).toBe('Showing 6 of 6 users')
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(card(/^Password over 365 days/).getAttribute('aria-pressed')).toBe('false')
  })

  test('each card switches its own filter on and off and leaves the others alone', async () => {
    const user = userEvent.setup()
    renderApp()
    await tableRows()
    const cards = [/^Password over/, /^No access in/, /^No MFA/].map((name) => card(name))
    const pressed = () => cards.map((button) => button.getAttribute('aria-pressed') === 'true')

    for (const button of cards) await user.click(button)
    expect(pressed()).toEqual([true, true, true])
    expect(await names()).toEqual(['Foo1 Bar1', 'Foo2 Bar2', 'Foo Bar4'])

    await user.click(cards[1]!)
    expect(pressed()).toEqual([true, false, true])
    await user.click(cards[2]!)
    expect(pressed()).toEqual([true, false, false])
    await user.click(screen.getByRole('radio', { name: 'Yes (4)' }))
    expect(pressed()).toEqual([true, false, false])
    await user.click(cards[0]!)
    expect(pressed()).toEqual([false, false, false])
  })

  test('the No MFA card and the MFA switch are the same filter', async () => {
    const user = userEvent.setup()
    renderApp()
    await tableRows()

    await user.click(card(/^No MFA/))
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'No (4)' }).checked).toBe(true)
    expect(await names()).toEqual(['Foo1 Bar1', 'Foo2 Bar2', 'Foo Bar4', 'Human2'])

    await user.click(screen.getByRole('radio', { name: 'All (8)' }))
    expect(card(/^No MFA/).getAttribute('aria-pressed')).toBe('false')
  })
})

describe('the date counted to', () => {
  const field = () => screen.getByLabelText<HTMLInputElement>('Count days to')
  const shortcut = (name: string) => screen.getByRole('button', { name })
  const isPressed = (button: HTMLElement) => button.getAttribute('aria-pressed') === 'true'

  /** What the browser does when a day is picked in its calendar. */
  const pick = (day: string) => fireEvent.change(field(), { target: { value: day } })
  /** What it does when a key changes one part of the date. */
  const type = (key: string, day: string) => {
    fireEvent.keyDown(field(), { key })
    fireEvent.change(field(), { target: { value: day } })
  }
  const goBack = () =>
    act(async () => {
      window.history.back()
      await new Promise((resolve) => setTimeout(resolve, 20)) // It takes effect a moment later.
    })

  test('is today, as the API sees it', async () => {
    const fetchMock = renderApp()
    await tableRows()
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/users')
    expect(countedTo()).toBe('May 18 2025')
    expect(field().value).toBe('2025-05-18')
    expect(document.body.textContent).toContain('Live')
    expect(isPressed(shortcut('Today'))).toBe(true)
  })

  test('can be fixed in the address, and the page then says it is not live', async () => {
    const fetchMock = renderApp({ address: '/?asOf=2025-05-18' })
    await tableRows()
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/users?asOf=2025-05-18')
    expect(document.body.textContent).toContain('Current records, without newer accounts.')
    expect(document.body.textContent).not.toContain('Live')
    expect(field().value).toBe('2025-05-18')
    expect(isPressed(shortcut('Today'))).toBe(false)
    expect(isPressed(shortcut('Assignment’s table'))).toBe(true)
  })

  test('moves when a day is picked, keeps the filters, and moves back with the Back button', async () => {
    const fetchMock = renderApp({ replies: [ok(sample), ok(nextDay), ok(sample)] })
    await tableRows()
    await userEvent.click(screen.getByRole('radio', { name: 'No (4)' }))

    pick('2025-05-19')
    await vi.waitFor(() => expect(countedTo()).toBe('May 19 2025'))
    expect(window.location.search).toBe('?asOf=2025-05-19')
    expect(fetchMock.mock.lastCall![0]).toBe('/api/users?asOf=2025-05-19')
    expect(await tableRows()).toHaveLength(4)

    await goBack()
    await vi.waitFor(() => expect(countedTo()).toBe('May 18 2025'))
    expect(field().value).toBe('2025-05-18')
    expect(isPressed(shortcut('Today'))).toBe(true)
  })

  test('has shortcuts to the day of the assignment and back to today', async () => {
    renderApp()
    await tableRows()
    await userEvent.click(shortcut('Assignment’s table'))
    expect(window.location.search).toBe('?asOf=2025-05-18')
    await screen.findByText('Fixed date')

    await userEvent.click(shortcut('Today'))
    expect(window.location.search).toBe('')
    await screen.findByText('Live')
  })

  test.each([
    ['Enter', () => fireEvent.keyDown(field(), { key: 'Enter' })],
    ['leaving the field', () => fireEvent.blur(field())],
  ])('waits for a typed day to be finished with %s', async (_how, finish) => {
    const fetchMock = renderApp()
    await tableRows()

    // On the way to November the month reads January.
    type('1', '2025-01-18')
    type('1', '2025-11-18')
    expect(window.location.search).toBe('')

    finish()
    expect(window.location.search).toBe('?asOf=2025-11-18')
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(fetchMock.mock.lastCall![0]).toBe('/api/users?asOf=2025-11-18')
  })

  test('does not move when the field is left as it was, or on a day before the first account', async () => {
    const fetchMock = renderApp()
    await tableRows()
    expect(field().min).toBe('2018-04-08')

    fireEvent.blur(field())
    type('2', '0002-05-18')
    fireEvent.keyDown(field(), { key: 'Enter' })
    fireEvent.blur(field())

    expect(field().value).toBe('2025-05-18')
    expect(window.location.search).toBe('')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  test('keeps the rows, under their own date, until those for the new day arrive', async () => {
    let arrive = (_response: Response) => {}
    const slow = () => new Promise<Response>((resolve) => (arrive = resolve))
    renderApp({ replies: [ok(sample), slow] })
    await tableRows()

    pick('2025-05-19')
    await vi.waitFor(() => expect(screen.getByRole('main').getAttribute('aria-busy')).toBe('true'))
    expect(await tableRows()).toHaveLength(8)
    expect(countedTo()).toBe('May 18 2025')
    expect(screen.queryByText('Live')).not.toBeNull()

    await act(async () => arrive(Response.json(nextDay)))
    await vi.waitFor(() => expect(countedTo()).toBe('May 19 2025'))
    expect(screen.getByRole('main').getAttribute('aria-busy')).toBe('false')
    expect(screen.queryByText('Live')).toBeNull()
  })

  test('is not asked for again when someone returns to a day they already picked', async () => {
    const fetchMock = renderApp({ address: '/?asOf=2025-05-18', replies: [ok(sample), ok(nextDay)] })
    await tableRows()
    pick('2025-05-19')
    await vi.waitFor(() => expect(countedTo()).toBe('May 19 2025'))

    await goBack()
    await vi.waitFor(() => expect(countedTo()).toBe('May 18 2025'))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  test('explains a date that is both impossible and later than the day counted to', async () => {
    const earlier = { ...sample, asOf: '2020-12-31' }
    renderApp({ address: '/?asOf=2020-12-31', replies: [ok(earlier)] })
    const row = (await tableRows()).find(([name]) => name === 'Foo3 Bar3')
    expect(row![4]).toBe('Jan 3 2022Before create dateAfter Dec 31 2020')
  })

  test('shows what is wrong with an unusable date and offers a way back', async () => {
    renderApp({ address: '/?asOf=2025-02-30', replies: [failure(400, 'asOf must be one real date')] })
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('asOf must be one real date')
    expect(within(alert).getByRole('link', { name: 'Show today' }).getAttribute('href')).toBe('/')
    expect(within(alert).queryByRole('button', { name: 'Try again' })).toBeNull()
  })
})

describe('staying live', () => {
  test('an open page moves on by itself when the day changes', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    renderApp({ replies: [ok(sample), ok(nextDay)] })
    expect((await tableRows())[0]![3]).toContain('1325')

    await act(() => vi.advanceTimersByTimeAsync(60_000))

    expect((await tableRows())[0]![3]).toContain('1326')
    expect(countedTo()).toBe('May 19 2025')
  })

  test('a failed refresh keeps the rows, says so, and is made good by the next one', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    renderApp({ replies: [ok(sample), failure(500), ok(nextDay)] })
    await tableRows()

    await act(() => vi.advanceTimersByTimeAsync(60_000))
    expect(screen.getByRole('alert').textContent).toBe('Could not refresh. These counts are for May 18 2025 (UTC).')
    expect(await tableRows()).toHaveLength(8)
    expect(screen.queryByText('Live')).toBeNull()

    await act(() => vi.advanceTimersByTimeAsync(60_000))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByText('Live')).not.toBeNull()
    expect(countedTo()).toBe('May 19 2025')
  })

  /** What the browser does when someone comes back to the tab. */
  const returnToTab = () => act(async () => void window.dispatchEvent(new Event('visibilitychange')))

  test('coming back to the tab refreshes at once', async () => {
    const fetchMock = renderApp({ replies: [ok(sample), ok(nextDay)] })
    await tableRows()
    await returnToTab()
    await vi.waitFor(() => expect(countedTo()).toBe('May 19 2025'))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  test('counts to a fixed date are not asked for again', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const fetchMock = renderApp({ address: '/?asOf=2025-05-18' })
    await tableRows()
    await act(() => vi.advanceTimersByTimeAsync(180_000))
    await returnToTab()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('requests', () => {
  test('are tried once more when the API fails, but not when the request was wrong', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const failing = renderApp({ replies: [failure(500)], retry: true })
    await act(() => vi.advanceTimersByTimeAsync(5_000))
    expect(failing).toHaveBeenCalledTimes(2)
    cleanup()

    const wrong = renderApp({ address: '/?asOf=nope', replies: [failure(400, 'bad date')], retry: true })
    await act(() => vi.advanceTimersByTimeAsync(5_000))
    expect(wrong).toHaveBeenCalledTimes(1)
  })

  test('give up after ten seconds', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    const fetchMock = renderApp()
    await tableRows()
    expect(timeout).toHaveBeenCalledWith(10_000)
    expect(fetchMock.mock.calls[0]![1].signal).toBeInstanceOf(AbortSignal)
  })

  test('are not trusted when they answer with something other than a list', async () => {
    renderApp({ replies: [() => new Response('<!doctype html>')] })
    expect((await screen.findByRole('alert')).textContent).toContain('The API did not send a list of users.')
  })
})

describe('a failed first load', () => {
  test('can be tried again without losing the keyboard position', async () => {
    renderApp({ replies: [failure(500), ok(sample)] })
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('The API answered with status 500.')

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }))

    expect(await tableRows()).toHaveLength(8)
    expect(document.activeElement).toBe(screen.getByRole('main'))
  })

  test('keeps its message on screen until then', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const fetchMock = renderApp({ replies: [failure(500)] })
    const alert = await screen.findByRole('alert')
    await act(() => vi.advanceTimersByTimeAsync(180_000))
    expect(alert.isConnected).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  test('is explained in our words when the API cannot be reached', async () => {
    const unreachable = () => {
      throw new TypeError('Failed to fetch')
    }
    renderApp({ replies: [unreachable] })
    expect((await screen.findByRole('alert')).textContent).toContain('The API could not be reached.')
  })
})
