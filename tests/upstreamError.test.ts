import { describe, expect, test } from 'bun:test';
import { readUpstreamError } from '@/utils/upstreamError';

describe('readUpstreamError', () => {
  test('takes the sentence out of the JSON a provider answered with', () => {
    const body = '{"type":"error","error":{"type":"auth_error","message":"Token has expired."}}';
    expect(readUpstreamError(body)).toBe('Token has expired.');
    expect(readUpstreamError(`status 401: ${body}`)).toBe('Token has expired.');
  });

  test('looks through nested bodies and falls back to the type', () => {
    const inner = JSON.stringify({ error: { message: 'The usage limit has been reached' } });
    expect(readUpstreamError(JSON.stringify({ error: { message: inner } }))).toBe(
      'The usage limit has been reached'
    );
    expect(readUpstreamError('{"error":"invalid_grant"}')).toBe('invalid_grant');
    expect(readUpstreamError('{"error":{"type":"overloaded_error"}}')).toBe('overloaded_error');
  });

  test('keeps anything it cannot read', () => {
    for (const raw of ['usage limit reached', 'bad {json', '', '{"code":7}']) {
      expect(readUpstreamError(raw)).toBe(raw);
    }
  });
});
