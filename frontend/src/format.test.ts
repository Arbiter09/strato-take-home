import { expect, test } from 'vitest'
import { formatDate } from './format'

test('a date does not slip to the day before when the viewer is west of UTC', () => {
  // Proves the tests really run in such a time zone. On a machine set to UTC
  // the next line would pass even if formatDate had the bug.
  expect(new Date('2020-10-01').getDate()).toBe(30)

  expect(formatDate('2020-10-01')).toBe('Oct 1 2020')
})
