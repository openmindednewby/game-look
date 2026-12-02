import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { index: 'src/index.ts', three: 'src/three/index.ts', 'bake-cli': 'src/bake/cli.ts' },
  format: ['cjs', 'esm'],
  dts: { compilerOptions: { rootDir: 'src' } },
  splitting: false,
  sourcemap: true,
  treeshake: true,
  target: 'es2020',
  outDir: 'dist',
  external: ['three'],
});
