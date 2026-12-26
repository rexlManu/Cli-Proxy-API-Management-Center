import { isRecord } from '@/utils/helpers';

const messageIn = (value: unknown): string => {
  if (typeof value === 'string') return readUpstreamError(value);
  if (!isRecord(value)) return '';
  return (
    messageIn(value.error) ||
    messageIn(value.message) ||
    messageIn(value.detail) ||
    messageIn(value.type)
  );
};

/**
 * The sentence inside an upstream error, for people. Providers answer with JSON, sometimes
 * nested or behind a prefix such as `429:`. Anything else stays as it is.
 */
export function readUpstreamError(raw: string): string {
  const start = raw.indexOf('{');
  if (start < 0) return raw.trim();
  try {
    return messageIn(JSON.parse(raw.slice(start, raw.lastIndexOf('}') + 1))) || raw.trim();
  } catch {
    return raw.trim();
  }
}
