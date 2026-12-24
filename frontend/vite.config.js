import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('.', import.meta.url));
  const envDir = fileURLToPath(new URL('..', import.meta.url));
  const env = loadEnv(mode, envDir, '');
  return {
    root, envDir, plugins: [react()],
    server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:' + (env.PORT || 4000) } },
    build: { outDir: 'dist', emptyOutDir: true }
  };
});
