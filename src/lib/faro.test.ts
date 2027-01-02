import { TransportItemType } from '@grafana/faro-web-sdk';
import { afterEach, expect, it, vi } from 'vitest';
import { logError } from './error-logger';
import { beforeSend, initFaro } from './faro';

const url = 'https://faro-collector-test.grafana.net/collect/test';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  history.replaceState(null, '', '/');
});

it('removes Web Vital attribution and sensitive metadata', () => {
  const item = beforeSend({
    type: TransportItemType.MEASUREMENT,
    meta: { user: { email: 'secret' }, page: { url: 'secret' } },
    payload: {
      type: 'web-vitals',
      values: { lcp: 100 },
      timestamp: 'now',
      context: { target: 'secret' },
    },
  });
  expect(item?.payload).toMatchObject({ values: { lcp: 100 } });
  expect(JSON.stringify(item)).not.toContain('secret');
});

it('sends only sanitized errors through the real SDK', async () => {
  vi.stubEnv('PROD', true);
  vi.stubEnv('DEV', false);
  vi.stubGlobal('__APP_VERSION__', '1.2.3');
  history.replaceState(null, '', '/secret?code=secret#secret');
  const send = vi.fn<typeof fetch>().mockResolvedValue(new Response());
  vi.stubGlobal('fetch', send);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  initFaro();
  initFaro('https://other.invalid/collect/test');
  initFaro(url);
  initFaro(url);
  logError(new Error('secret'), { source: 'ErrorBoundary', componentStack: 'secret' });
  logError('secret', { source: 'secret' });
  await vi.waitFor(() => expect(send).toHaveBeenCalled(), { timeout: 3000 });
  expect(send.mock.calls.map(([endpoint]) => endpoint)).toEqual([url]);
  const requests = send.mock.calls.map(([, options]) => JSON.parse(String(options?.body)));
  expect(JSON.stringify(requests)).not.toContain('secret');
  expect(requests.flatMap((r) => r.exceptions ?? [])).toEqual([
    expect.objectContaining({ value: 'ErrorBoundary' }),
  ]);
  expect(requests.flatMap((r) => r.events ?? [])).toEqual([
    expect.objectContaining({ name: 'session_start' }),
  ]);
  const { meta } = requests[0];
  expect(meta.sdk).toEqual({ name: 'faro-web', version: expect.stringMatching(/^\d+\./) });
  expect(meta.session.id).toBeTruthy();
  expect(new Headers(send.mock.calls[0][1]?.headers).get('x-faro-session-id')).toBe(
    meta.session.id,
  );
  expect(meta.app.version).toBe('1.2.3');
});
