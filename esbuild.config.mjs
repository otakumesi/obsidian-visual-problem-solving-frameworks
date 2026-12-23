import esbuild from 'esbuild';
import { builtinModules } from 'node:module';
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('dist', { recursive: true });
await esbuild.build({
	entryPoints: ['src/main.ts'],
	bundle: true,
	format: 'cjs',
	target: 'es2020',
	platform: 'browser',
	outfile: 'dist/main.js',
	external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*', ...builtinModules],
	logLevel: 'info',
	sourcemap: 'inline',
});
copyFileSync('manifest.json', 'dist/manifest.json');
copyFileSync('styles.css', 'dist/styles.css');
