// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import config from '../vite.config.js';

afterEach(() => vi.unstubAllEnvs());
const lire = (mode) => config({ mode, command: 'serve' });

describe('vite.config', () => {
  it('ne transmet au navigateur que l’adresse de la passerelle', () => {
    vi.stubEnv('GATEWAY_PORT', '9999');
    vi.stubEnv('GATEWAY_PORT_SECRET', 'non');
    expect(lire('development').define).toEqual({ __URL_PASSERELLE__: '"http://localhost:9999"' });
  });

  it('refuse de démarrer sans GATEWAY_PORT', () => {
    vi.stubEnv('GATEWAY_PORT', '');
    expect(() => lire('development')).toThrow(/GATEWAY_PORT manquant/);
  });

  it('écoute sur 5173 sans changer de port', () => {
    vi.stubEnv('GATEWAY_PORT', '9999');
    expect(lire('development').server).toEqual({ port: 5173, strictPort: true });
  });
});
