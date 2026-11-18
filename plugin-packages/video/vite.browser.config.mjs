import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2022',
    outDir: 'dist/browser',
    emptyOutDir: true,
    lib: { entry: 'src/browser/entry.mts', formats: ['es'], fileName: () => 'entry.mjs' }
  }
});
