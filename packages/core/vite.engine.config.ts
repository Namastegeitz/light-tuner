// Builds src/engine.ts into one plain script for the iPhone app's JavaScriptCore: `LightTunerCore.now(...)`.
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: '../../apps/ios/build-assets/engine',
    emptyOutDir: true,
    target: 'es2020',
    minify: true,
    lib: { entry: 'src/engine.ts', formats: ['iife'], name: 'LightTunerCore', fileName: () => 'core.js' },
  },
});
