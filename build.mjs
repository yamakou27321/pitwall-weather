// 本番ビルド: テスト → 公開に必要なファイルだけ dist/ へコピー
await import('./test.mjs');
import { copyFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
mkdirSync('dist', { recursive: true });
for (const f of ['index.html', 'app.js', 'logic.js', 'i18n.js', 'style.css', 'sw.js', 'manifest.webmanifest', 'robots.txt', 'sitemap.xml', 'ogp.png']) copyFileSync(f, `dist/${f}`);
mkdirSync('dist/icons', { recursive: true });
for (const f of readdirSync('icons')) copyFileSync(`icons/${f}`, `dist/icons/${f}`);
if (existsSync('PITWALL_v1.0.apk')) copyFileSync('PITWALL_v1.0.apk', 'dist/PITWALL_v1.0.apk');
console.log('build OK -> dist/');
