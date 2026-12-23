import { describe, expect, test } from 'bun:test'
import { describeError } from './error-handler'

describe('describeError', () => {
  test('omits the query parameters that Drizzle adds to its errors', () => {
    const error = new Error('Failed query: insert into players\nparams: 987654321', {
      cause: new Error('connection refused'),
    })
    expect(describeError(error)).toContain('connection refused')
    expect(describeError(error)).not.toContain('987654321')
  })
})
