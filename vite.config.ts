import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const steamCdnProxy = {
  '/steam-cdn': {
    target: 'https://cdn.cloudflare.steamstatic.com',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/steam-cdn/, ''),
  },
};

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: steamCdnProxy,
  },
  preview: {
    proxy: steamCdnProxy,
  },
});
