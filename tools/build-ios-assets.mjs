// Builds what the iPhone app copies in at build time: the phone screen and the engine. Run: npm run build:ios
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';

const run = (args, cwd) => execFileSync(process.execPath, args, { cwd, stdio: 'inherit' });
run(['../../node_modules/vite/bin/vite.js', 'build', '--logLevel', 'warn'], 'apps/phone');
run(['../../node_modules/vite/bin/vite.js', 'build', '-c', 'vite.engine.config.ts', '--logLevel', 'warn'], 'packages/core');
rmSync('apps/ios/build-assets/www', { recursive: true, force: true });
// The installable-web-app files are not needed inside the app.
cpSync('apps/phone/dist', 'apps/ios/build-assets/www', { recursive: true, filter: (f) => !/sw\.js$|manifest\.webmanifest$|icon-512|maskable/.test(f) });
console.log('Built apps/ios/build-assets (screen and engine).');
