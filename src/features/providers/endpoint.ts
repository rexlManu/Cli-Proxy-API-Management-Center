const parse = (value: string | null | undefined): URL | null => {
  try {
    const url = new URL(value ?? '');
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
};

/** Base URLs may include userinfo or query-string credentials. Keep those out of the DOM. */
export const displayEndpoint = (value: string | null | undefined): string | null => {
  const url = parse(value);
  return url && `${url.origin}${url.pathname === '/' ? '' : url.pathname}`;
};

export const endpointHost = (value: string | null | undefined): string | null =>
  parse(value)?.host ?? null;
