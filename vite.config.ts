import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function devAiProxyPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'dev-ai-proxy',
    configureServer(server) {
      // Populate server-side env vars locally during `vite dev` only (never exposed to browser bundle)
      for (const key of ['GEMINI_API_KEY', 'GROQ_API_KEY', 'VITE_GEMINI_API_KEY', 'VITE_GROQ_API_KEY', 'VITE_FIREBASE_API_KEY', 'GMAIL_USER', 'GMAIL_APP_PASSWORD', 'CONTACT_EMAIL_TO']) {
        if (env[key] && !process.env[key]) {
          process.env[key] = env[key];
        }
      }
      server.middlewares.use('/api/ai', async (req, res, next) => {
        try {
          const mod = await server.ssrLoadModule('/api/ai.ts');
          await mod.default(req, res);
        } catch (err) {
          next(err);
        }
      });
      server.middlewares.use('/api/contact', async (req, res, next) => {
        try {
          const mod = await server.ssrLoadModule('/api/contact.ts');
          await mod.default(req, res);
        } catch (err) {
          next(err);
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [react(), devAiProxyPlugin(env)],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
  };
});
