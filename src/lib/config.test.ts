import { afterEach, expect, it, vi } from 'vitest';
import { getConfig } from './config';

afterEach(() => {
  vi.unstubAllEnvs();
});

it.each([undefined, ''])('uses the browser origin when VITE_API_URL is %s', (value) => {
  vi.stubEnv('VITE_API_URL', value);
  expect(getConfig().VITE_API_URL).toBe(window.location.origin);
});

it('preserves an explicit API origin', () => {
  vi.stubEnv('VITE_API_URL', 'https://app.example.test');
  expect(getConfig().VITE_API_URL).toBe('https://app.example.test');
});
