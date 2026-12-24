import { describe, expect, test } from 'vitest'
import sampleFile from '../../backend/internal/api/testdata/users-2025-05-18.json'
import type { User, UsersResponse } from './api'
import { filterUsers, nextSort, NO_FILTERS, type Sort, sortUsers, summarize } from './users'

const sample = (sampleFile as UsersResponse).users
const past: Partial<User> = { passwordStale: true, accessStale: true }
const within: Partial<User> = { passwordStale: false, accessStale: false }

describe('summarize', () => {
  test.each([
    [
      'some users flagged',
      sample,
      ['7 of 8 users have an old password or no recent access.', '4 of them have no MFA.'],
    ],
    [
      'everyone flagged for both',
      sample.map((user) => ({ ...user, ...past })),
      ['All 8 users have an old password and no recent access.', '4 of them have no MFA.'],
    ],
    [
      'everyone flagged, but nobody for both',
      sample.map((user, i) => ({ ...user, passwordStale: i % 2 === 0, accessStale: i % 2 === 1 })),
      ['8 of 8 users have an old password or no recent access.', '4 of them have no MFA.'],
    ],
    [
      'nobody flagged',
      sample.map((user) => ({ ...user, ...within })),
      ['No user has an old password or lacks recent access.'],
    ],
    [
      'exactly one, without MFA',
      sample.map((user) => ({ ...user, ...(user.name === 'Human2' ? past : within) })),
      ['1 of 8 users has an old password or no recent access.', 'That user has no MFA.'],
    ],
    [
      'everyone flagged has MFA',
      sample.filter((user) => user.mfaEnabled),
      ['3 of 4 users have an old password or no recent access.', 'All of them have MFA.'],
    ],
  ])('%s', (_name, users, sentences) => {
    expect(summarize(users)).toEqual(sentences)
  })
})

describe('filterUsers', () => {
  const names = (filters: Partial<typeof NO_FILTERS>) =>
    filterUsers(sample, { ...NO_FILTERS, ...filters }).map((user) => user.name)

  test('keeps everyone when no filter is in use', () => {
    expect(names({})).toHaveLength(8)
  })

  test('filters by each condition', () => {
    expect(names({ passwordStale: true })).not.toContain('Human1')
    expect(names({ accessStale: true })).not.toContain('Human2')
    expect(names({ noMfa: true })).toEqual(['Foo1 Bar1', 'Foo2 Bar2', 'Foo Bar4', 'Human2'])
  })

  test('combines conditions, so each one narrows the list', () => {
    const byAccess = names({ accessStale: true })
    const andPassword = names({ accessStale: true, passwordStale: true })
    const andNoMfa = names({ accessStale: true, passwordStale: true, noMfa: true })
    expect(byAccess).toEqual(['Foo Bar1', 'Foo1 Bar1', 'Foo2 Bar2', 'Foo3 Bar3', 'Foo Bar4', 'Human1'])
    expect(andPassword).toEqual(['Foo Bar1', 'Foo1 Bar1', 'Foo2 Bar2', 'Foo3 Bar3', 'Foo Bar4'])
    expect(andNoMfa).toEqual(['Foo1 Bar1', 'Foo2 Bar2', 'Foo Bar4'])
  })
})

describe('sortUsers', () => {
  const names = (key: Sort['key'], direction: Sort['direction']) =>
    sortUsers(sample, { key, direction }).map((user) => user.name)

  test('puts a user with no day count last in both directions', () => {
    const longestFirst = names('daysSinceLastAccess', 'descending')
    expect(longestFirst).toEqual([
      'Foo3 Bar3',
      'Foo Bar4',
      'Human1',
      'Foo Bar1',
      'Foo1 Bar1',
      'Foo2 Bar2',
      'Human2',
      'Human3',
    ])
    expect(names('daysSinceLastAccess', 'ascending')).toEqual([...longestFirst.slice(0, 7).toReversed(), 'Human3'])
  })

  test('keeps ties in their original order in both directions', () => {
    // Human1 and Human3 changed their passwords on the same day.
    expect(names('daysSincePasswordChange', 'ascending').slice(0, 2)).toEqual(['Human1', 'Human3'])
    expect(names('daysSincePasswordChange', 'descending').slice(-2)).toEqual(['Human1', 'Human3'])
  })

  test('sorts dates by time, names by letter and MFA with "No" first', () => {
    expect(names('passwordChangedDate', 'ascending')[0]).toBe('Foo1 Bar1')
    expect(names('name', 'ascending').slice(0, 3)).toEqual(['Foo Bar1', 'Foo Bar4', 'Foo1 Bar1'])
    expect(names('mfaEnabled', 'ascending').slice(0, 4)).toEqual(['Foo1 Bar1', 'Foo2 Bar2', 'Foo Bar4', 'Human2'])
  })

  test('leaves the list it was given alone', () => {
    const before = [...sample]
    names('name', 'descending')
    expect(sample).toEqual(before)
  })
})

describe('clicking a heading', () => {
  test.each(['daysSincePasswordChange', 'daysSinceLastAccess'] as const)(
    'on %s sorts longest first, reverses, then restores the original order',
    (key) => {
      const first = nextSort(null, key)
      const second = nextSort(first, key)
      expect(first).toEqual({ key, direction: 'descending' })
      expect(second).toEqual({ key, direction: 'ascending' })
      expect(nextSort(second, key)).toBeNull()
    },
  )

  test('on another column starts over with that one', () => {
    expect(nextSort({ key: 'daysSinceLastAccess', direction: 'descending' }, 'name')).toEqual({
      key: 'name',
      direction: 'ascending',
    })
  })
})
