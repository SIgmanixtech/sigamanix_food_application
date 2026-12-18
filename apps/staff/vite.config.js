import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served at /staff/ on the same address as the customer app, so all apps share one demo database.
export default defineConfig({
  base: '/staff/',
  plugins: [react()],
  server: { port: 5174, strictPort: true },
  build: { outDir: 'dist', sourcemap: false }
});
