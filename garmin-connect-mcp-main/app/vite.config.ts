import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: resolve(__dirname),
  plugins: [react()],
  build: {
    outDir: resolve(__dirname, '../build-app'),
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    strictPort: false,
    fs: {
      allow: [resolve(__dirname), resolve(__dirname, '../src')],
    },
  },
});
