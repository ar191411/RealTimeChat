import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// VITE_ALLOWED_HOSTS: comma-separated list of allowed hostnames, or 'all' to allow everything.
// Set via environment variable from dev.sh / dev.bat.
const rawHosts = process.env.VITE_ALLOWED_HOSTS || '';
const allowedHosts = rawHosts === 'all' ? true
  : rawHosts ? rawHosts.split(',').map((h) => h.trim())
  : undefined;

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    ...(allowedHosts !== undefined && { allowedHosts }),
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
