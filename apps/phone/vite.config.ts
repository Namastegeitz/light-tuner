import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Lists every built file inside the service worker, so the whole app works offline after one visit. */
function offline(): Plugin {
  const publicFiles = (dir: string, base = ''): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? publicFiles(`${dir}/${f.name}`, `${base}${f.name}/`) : [`${base}${f.name}`]));
  return {
    name: 'offline-list',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = ['./', ...Object.keys(bundle).filter((f) => f !== 'index.html'), ...publicFiles('public').filter((f) => !f.endsWith('.txt'))];
      const hash = createHash('sha256');
      for (const part of Object.values(bundle)) hash.update(part.type === 'chunk' ? part.code : part.source);
      for (const f of publicFiles('public')) hash.update(readFileSync(`public/${f}`));
      const source = readFileSync('src/sw.js', 'utf8').replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace("'__FILES__'", JSON.stringify(files));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  base: './',
  build: { target: 'es2022', modulePreload: { polyfill: false } },
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  plugins: [offline()],
});
