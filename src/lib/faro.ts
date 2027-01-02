import type { TransportItem } from '@grafana/faro-web-sdk';

const sources = new Set([
  'GlobalError',
  'UnhandledRejection',
  'ErrorBoundary',
  'QueryCache',
  'MutationCache',
  'SilentRenewError',
]);
let ready: ReturnType<typeof startFaro> | undefined;

export async function reportError(source?: string) {
  if (!ready || !source || !sources.has(source)) return;
  try {
    (await ready)?.api.pushError(new Error(source));
  } catch {
    // Reporting must never trigger another unhandled rejection.
  }
}

// Rebuild outgoing records. Faro can include raw URLs, DOM selectors and stack frames.
export function beforeSend({ type, payload, meta }: TransportItem): TransportItem | null {
  const { name, version, os } = meta.browser ?? {};
  const safeMeta = {
    app: meta.app,
    sdk: meta.sdk && { name: meta.sdk.name, version: meta.sdk.version },
    browser: { name, version, os },
    // Faro consumes the sampling flag after this filter.
    session: meta.session && {
      id: meta.session.id,
      attributes: { isSampled: meta.session.attributes?.isSampled ?? 'false' },
    },
    page: { url: location.origin },
  };
  if (type === 'exception' && 'value' in payload && sources.has(payload.value)) {
    const { timestamp, value } = payload;
    return { type, meta: safeMeta, payload: { timestamp, type: 'Error', value } };
  }
  if (type === 'measurement' && 'values' in payload && payload.type === 'web-vitals') {
    const { timestamp, values } = payload;
    return { type, meta: safeMeta, payload: { timestamp, type: 'web-vitals', values } };
  }
  if (
    type === 'event' &&
    'name' in payload &&
    ['session_start', 'session_extend'].includes(payload.name)
  ) {
    const { timestamp, name } = payload;
    return { type, meta: safeMeta, payload: { timestamp, name, attributes: {} } };
  }
  return null;
}

const collector = /^https:\/\/faro-collector-[a-z0-9-]+\.grafana\.net\/collect\/[a-zA-Z0-9_-]+$/;

export function initFaro(url?: string) {
  if (!import.meta.env.PROD || !url || (url !== '/faro' && !collector.test(url))) return;
  ready ??= startFaro(url);
}

async function startFaro(url: string) {
  try {
    const {
      initializeFaro,
      browserMeta,
      sdkMeta,
      SessionInstrumentation,
      WebVitalsInstrumentation,
    } = await import('@grafana/faro-web-sdk');
    return initializeFaro({
      url,
      app: { name: 'budget-buddy-web-app', version: __APP_VERSION__, environment: 'production' },
      preventGlobalExposure: true,
      metas: [browserMeta, sdkMeta],
      instrumentations: [new SessionInstrumentation(), new WebVitalsInstrumentation()],
      sessionTracking: { persistent: false, samplingRate: 1 },
      beforeSend,
    });
  } catch {
    console.warn('Faro unavailable');
  }
}
