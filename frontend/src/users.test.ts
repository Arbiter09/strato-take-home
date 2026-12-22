import { describe, expect, test } from 'vitest'
import sampleFile from '../../backend/internal/api/testdata/users-2025-05-18.json'
import type { User, UsersResponse } from './api'
import { summarize } from './users'

const sample = (sampleFile as UsersResponse).users
const past: Partial<User> = { passwordStale: true, accessStale: true }
const within: Partial<User> = { passwordStale: false, accessStale: false }

describe('summarize', () => {
  test.each([
    ['some users past a limit', sample, '7 of 8 users are past a limit. 4 of them have no MFA.'],
    [
      'everyone past both',
      sample.map((user) => ({ ...user, ...past })),
      'All 8 users are past both limits. 4 of them have no MFA.',
    ],
    ['nobody past a limit', sample.map((user) => ({ ...user, ...within })), 'No users are past a limit.'],
    [
      'exactly one, without MFA',
      sample.map((user) => ({ ...user, ...(user.name === 'Human2' ? past : within) })),
      '1 of 8 users is past a limit. 1 of them has no MFA.',
    ],
    [
      'everyone flagged has MFA',
      sample.filter((user) => user.mfaEnabled),
      '3 of 4 users are past a limit. All of them have MFA.',
    ],
  ])('%s', (_name, users, sentence) => {
    expect(summarize(users)).toBe(sentence)
  })
})
