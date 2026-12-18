import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The customer app is the front door. In development it also forwards /staff/ and /admin/ to the other
// two dev servers, so all three apps run on http://localhost:5173 and share one demo database.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/staff': { target: 'http://localhost:5174', ws: true },
      '/admin': { target: 'http://localhost:5175', ws: true }
    }
  },
  build: { outDir: 'dist', sourcemap: false }
});
