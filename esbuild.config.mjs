import esbuild from 'esbuild';
import { builtinModules } from 'node:module';
import { copyFileSync, mkdirSync } from 'node:fs';

// node esbuild.config.mjs        公開用（圧縮、ソースマップなし）
// node esbuild.config.mjs dev    開発用（ソースマップ付き、変更を見張って作り直す）
const dev = process.argv[2] === 'dev';

mkdirSync('dist', { recursive: true });
const copyStatic = () => {
	copyFileSync('manifest.json', 'dist/manifest.json');
	copyFileSync('styles.css', 'dist/styles.css');
};
const options = {
	entryPoints: ['src/main.ts'],
	bundle: true,
	format: 'cjs',
	target: 'es2020',
	platform: 'browser',
	outfile: 'dist/main.js',
	external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*', ...builtinModules],
	logLevel: 'info',
	sourcemap: dev ? 'inline' : false,
	minify: !dev,
	treeShaking: true,
	plugins: [{ name: 'copy-static', setup: (b) => b.onEnd(copyStatic) }],
};
if (dev) {
	const ctx = await esbuild.context(options);
	await ctx.watch();
} else {
	await esbuild.build(options);
}
