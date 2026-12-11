import { describe, expect, it, vi } from 'vitest';

// A bundled Pi CLI ships no copy of its own package on disk, so a runtime import() of the host
// package fails natively even though Pi supplies it for static imports
// (earendil-works/pi#10228). Session start must not throw in that case.
vi.mock('@earendil-works/pi-coding-agent', () => {
  throw Object.assign(new Error("Cannot find package '@earendil-works/pi-coding-agent'"), {
    code: 'ERR_MODULE_NOT_FOUND',
  });
});
vi.mock('../config.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../config.js')>()),
  loadConfigFromFile: () => ({}),
}));
vi.mock('../otel.js', () => ({
  createTelemetryExporter: () => ({
    publish: async () => {},
    flush: async () => {},
    close: async () => {},
  }),
}));

import telemetryExtension from '../extension.js';

describe('host runtime unavailable', () => {
  it('starts a session and records input without the Pi runtime module', async () => {
    const handlers = new Map<string, (...args: any[]) => unknown>();
    telemetryExtension({
      on: (name: string, handler: (...args: any[]) => unknown) => handlers.set(name, handler),
      registerCommand() {},
    } as any);

    const ctx = {
      sessionManager: { getSessionId: () => 'session-without-runtime', getEntries: () => [] },
      ui: { setStatus: () => {} },
    };

    await expect(handlers.get('session_start')!({}, ctx)).resolves.toBeUndefined();
    await expect(
      handlers.get('input')!({ type: 'input', text: 'hello' }, ctx),
    ).resolves.toBeUndefined();
  });
});
