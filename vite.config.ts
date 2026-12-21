import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { createAuthMiddleware } from './server/auth.mjs';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const auth = createAuthMiddleware(env);
  return {
    plugins: [
      react(), tailwindcss(),
      {
        name: 'kia-auth',
        configureServer(server) { server.middlewares.use(auth); },
        configurePreviewServer(server) { server.middlewares.use(auth); },
      },
    ],
    resolve: { alias: { '@': path.resolve(__dirname, '.') } },
    server: {
      hmr: env.DISABLE_HMR !== 'true',
      watch: env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
