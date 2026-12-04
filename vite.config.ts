import { defineConfig } from 'vite';
import { pwa } from './build/pwa-plugin';

// Base path: BASE_PATH env or `vite build --base=/play/nebula-haul/`. Defaults to "/".
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [pwa('nebula-haul')],
  server: { host: '127.0.0.1', port: 5737, strictPort: true },
  preview: { host: '127.0.0.1', port: 5738, strictPort: true },
});
