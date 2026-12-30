// 公開中のデザインを dist/ に、ほかの候補を dist/design/(デザイン名)/ に書き出す。
// どのデザインも同じページ・同じ文章から作り、見た目だけが変わる。
import { execFileSync } from 'node:child_process';
import { appendFile, cp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { designs, readSettings, useDesign } from './use-design.mjs';

const { active, switcher } = await readSettings();
const TMP = 'node_modules/.designs';

const build = async (id, outDir, candidate) => {
  console.log(`[デザイン] ${id} を作成しています`);
  await useDesign(id);
  execFileSync('npx', ['--no-install', 'astro', 'build', '--outDir', outDir], {
    stdio: 'inherit',
    env: { ...process.env, DESIGN_CANDIDATE: candidate ? '1' : '' },
  });
};

/** サイト内リンクを、そのデザインの中で移動するURLに書き換える(画像や管理画面などの共通ファイルは除く) */
const SHARED = '_astro/|_img/|uploads/|admin/|api/|design/|[^"/?#]+\\.(?:png|jpg|svg|xml|txt|ico)"|/';
const LINK = new RegExp(`(\\s(?:href|action|data-thanks)=")/(?!${SHARED})`, 'g');
const rewrite = async (dir, base) => {
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
    const file = path.join(entry.parentPath, entry.name);
    if (file.startsWith(path.join(dir, 'admin'))) continue;
    const html = await readFile(file, 'utf8');
    await writeFile(file, html.replace(LINK, `$1${base}`).replaceAll(`"/design/${active}/`, '"/'));
  }
};

await rm(TMP, { recursive: true, force: true });
await build(active, 'dist', false);
if (switcher) {
  for (const { id } of designs.filter((d) => d.id !== active)) {
    const out = `${TMP}/${id}`;
    await build(id, out, true);
    await rewrite(out, `/design/${id}/`);
    await cp(`${out}/_astro`, 'dist/_astro', { recursive: true });
    await cp(out, `dist/design/${id}`, {
      recursive: true,
      filter: (src) => !/[\\/]_astro$|\.(xml|txt)$/.test(src),
    });
  }
  await rewrite('dist', '/');
}
// 公開中のデザインを変えたあとも、候補だったときのURLを開けるようにする
await appendFile('dist/_redirects', `\n/design/${active}/* /:splat 302\n`);
await useDesign(active);
