import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { DayCount } from './DayCount'

afterEach(cleanup)

test.each([
  { name: 'splits where the limit is passed', days: 400, limit: 100, longest: 400, parts: ['25%', '75%'] },
  { name: 'has one part up to the last good day', days: 89, limit: 89, longest: 100, parts: ['89%'] },
  { name: 'starts its second part on the next day', days: 90, limit: 89, longest: 100, parts: ['89%', '1%'] },
])('the bar $name', ({ days, limit, longest, parts }) => {
  const { container } = render(<DayCount days={days} limit={limit} pastLimit={false} longest={longest} />)
  const widths = Array.from(container.querySelectorAll<HTMLElement>('[style]'), (part) => part.style.width)
  expect(widths).toEqual(parts)
})
