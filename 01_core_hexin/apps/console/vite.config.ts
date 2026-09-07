import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig(({ command }) => {
  if (command === 'build') validateClientBuildEnvironment(process.env);
  const build = buildDefinition();
  return {
    plugins: [react(), tailwindcss()],
    define: {
      __SHOP_BUILD_COMMIT__: JSON.stringify(build.commit),
      __SHOP_BUILD_BRANCH__: JSON.stringify(build.branch),
      __SHOP_BUILD_ID__: JSON.stringify(build.id),
      __SHOP_BUILD_DIRTY__: JSON.stringify(build.dirty),
    },
    build: { manifest: true },
    server: {
      port: 5173,
      /**
       * In production Caddy reverse-proxies console.zhudatuan.com/api/* to the commerce
       * runtime. The dev server must do the same or every authenticated request
       * would hit the Vite server itself and fail.
       */
      proxy: {
        '/api': {
          target: process.env.COMMERCE_API_ORIGIN ?? 'http://127.0.0.1:3001',
          changeOrigin: false,
        },
      },
      // Automated environments may disable HMR and watching to reduce background work.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

const repositoryRoot = resolve(import.meta.dirname, '../../..');

function buildDefinition(): Readonly<{ commit: string; branch: string; id: string; dirty: boolean }> {
  const commit = process.env.SHOP_BUILD_COMMIT?.trim() || git(['rev-parse', 'HEAD']);
  const branch = process.env.SHOP_BUILD_BRANCH?.trim() || git(['branch', '--show-current']) || 'detached';
  const dirty = process.env.SHOP_BUILD_DIRTY === undefined ? git(['status', '--porcelain', '--untracked-files=no']).length > 0 : process.env.SHOP_BUILD_DIRTY === 'true';
  const id = process.env.SHOP_BUILD_ID?.trim() || `${commit.slice(0, 12)}${dirty ? '-dirty' : ''}`;
  return Object.freeze({ commit, branch, id, dirty });
}

function git(arguments_: readonly string[]): string {
  return execFileSync('git', ['-C', repositoryRoot, ...arguments_], { encoding: 'utf8' }).trim();
}

function validateClientBuildEnvironment(source: NodeJS.ProcessEnv): void {
  const apiBaseUrl = requiredBuildValue(source.VITE_API_BASE_URL, 'CLIENT_API_BASE_URL_MISSING');
  const authBaseUrl = requiredBuildValue(source.VITE_AUTH_BASE_URL, 'CLIENT_AUTH_BASE_URL_MISSING');
  const clientVersion = requiredBuildValue(source.VITE_CLIENT_VERSION, 'CLIENT_VERSION_MISSING');
  if (!/^https:\/\//.test(apiBaseUrl) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(apiBaseUrl)) {
    throw new Error('CLIENT_API_BASE_URL_INVALID');
  }
  if (!/^https:\/\//.test(authBaseUrl) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(authBaseUrl)) {
    throw new Error('CLIENT_AUTH_BASE_URL_INVALID');
  }
  if (!/^[0-9]+\.[0-9]+\.[0-9]+(?:-[a-z0-9.]+)?$/i.test(clientVersion)) throw new Error('CLIENT_VERSION_INVALID');
}

function requiredBuildValue(value: string | undefined, code: string): string {
  if (!value?.trim()) throw new Error(code);
  return value.trim();
}
