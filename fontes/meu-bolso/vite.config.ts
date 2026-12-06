import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('./package.json', 'utf8'));
const version: string = pkg.version;

/** Gera o service worker (funciona offline) com a lista de arquivos do build e a versão no nome do cache. */
function serviceWorker(): Plugin {
  return {
    name: 'meu-bolso-sw',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'sw.js' && !f.startsWith('supabase'));
      const precache = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', ...files];
      const src = readFileSync('./sw.template.js', 'utf8')
        .replace('__VERSION__', `${version}-${Date.now().toString(36)}`)
        .replace('__PRECACHE__', JSON.stringify([...new Set(precache)]));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [preact(), serviceWorker()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { target: 'es2020', outDir: 'dist', emptyOutDir: true, sourcemap: false },
  server: { host: true },
  test: { environment: 'node', include: ['tests/unit/**/*.test.ts'] },
} as never);
