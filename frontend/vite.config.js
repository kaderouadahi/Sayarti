import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // loadEnv filtre par préfixe : on ne garde que la clé exacte. process.env prime sur le .env de la racine.
  const { GATEWAY_PORT } = loadEnv(mode, '..', 'GATEWAY_PORT');
  if (mode !== 'test' && !GATEWAY_PORT) {
    throw new Error('GATEWAY_PORT manquant : définissez-le dans le fichier .env à la racine du projet.');
  }
  const passerelle = mode === 'test' ? 'http://passerelle.test' : `http://localhost:${GATEWAY_PORT}`;
  return {
    plugins: [react()],
    define: { __URL_PASSERELLE__: JSON.stringify(passerelle) },
    server: { port: 5173, strictPort: true },
    test: { environment: 'jsdom' },
  };
});
