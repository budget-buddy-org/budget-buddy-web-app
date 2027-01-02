import { afterEach, expect, it, vi } from 'vitest';
import { getConfig } from './config';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([undefined, ''])('uses the browser origin when VITE_API_URL is %s', (value) => {
  vi.stubEnv('VITE_API_URL', value);
  expect(getConfig().VITE_API_URL).toBe(window.location.origin);
});

it('preserves an explicit API origin', () => {
  vi.stubEnv('VITE_API_URL', 'https://app.example.test');
  expect(getConfig().VITE_API_URL).toBe('https://app.example.test');
});

it.each([undefined, ''])('leaves Faro disabled when VITE_FARO_URL is %s', (value) => {
  vi.stubEnv('VITE_FARO_URL', value);
  expect(getConfig().VITE_FARO_URL).toBeUndefined();
});

it('preserves the Faro collector path', () => {
  const url = 'https://faro-collector-test.grafana.net/collect/example';
  vi.stubEnv('VITE_FARO_URL', url);
  expect(getConfig().VITE_FARO_URL).toBe(url);
});

it.each(['', '$VITE_FARO_URL', 'https://faro-collector-test.grafana.net/collect/example'])(
  'loads Faro runtime configuration for "%s"',
  async (value) => {
    vi.resetModules();
    const { loadConfig } = await import('./config');
    vi.stubGlobal('fetch', async () =>
      Response.json({
        VITE_API_URL: 'https://app.example.test',
        VITE_OIDC_ISSUER: 'https://auth.example.test',
        VITE_OIDC_CLIENT_ID: 'web',
        VITE_FARO_URL: value,
      }),
    );
    expect((await loadConfig()).VITE_FARO_URL).toBe(value.startsWith('https') ? value : undefined);
  },
);
