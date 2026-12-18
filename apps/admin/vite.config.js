import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served at /admin/ on the same address as the customer app, so all apps share one demo database.
export default defineConfig({
  base: '/admin/',
  plugins: [react()],
  server: { port: 5175, strictPort: true },
  build: { outDir: 'dist', sourcemap: false }
});
