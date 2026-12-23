// 公開前の点検。ダミーの残りと、医療効果を断定する表現を一覧にする。
// CMSからの更新を止めないよう、見つかっても警告だけでビルドは続ける。
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const ROOT = 'src/content';
const NG = /治る|治り(?!療)|治せ|治し|完治|根治|効く|効きま|効果抜群|特効|必ず(良く|よく|改善|痩せ)|病気が(消え|なくな)|がんに|癌に/;

const dummies = [];
const claims = [];
for (const entry of await readdir(ROOT, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !/\.(md|ya?ml)$/.test(entry.name)) continue;
  const file = path.join(entry.parentPath, entry.name);
  (await readFile(file, 'utf8')).split('\n').forEach((line, i) => {
    const hit = `${file}:${i + 1}  ${line.trim().slice(0, 60)}`;
    if (line.includes('ダミー')) dummies.push(hit);
    if (NG.test(line)) claims.push(hit);
  });
}

const report = (title, list) => {
  if (!list.length) return console.log(`[点検] ${title}: なし`);
  console.warn(`[点検] ${title}: ${list.length} 件`);
  list.forEach((l) => console.warn(`  - ${l}`));
};
report('ダミーのままの項目', dummies);
report('医療効果を断定している可能性のある表現', claims);
