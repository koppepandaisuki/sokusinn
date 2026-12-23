// public/uploads の画像から WebP / AVIF の各サイズを作り、一覧を src/generated/images.json に書き出す。
// CMSでアップロードされた画像はこの処理を通して配信される(元画像はOGPなどの予備として残る)。
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const SRC = 'public/uploads';
const OUT = 'public/_img';
const MANIFEST = 'src/generated/images.json';
const WIDTHS = [400, 800, 1200, 1600];
const RASTER = /\.(jpe?g|png|webp|avif)$/i;

await mkdir(SRC, { recursive: true });
await mkdir(OUT, { recursive: true });
await mkdir(path.dirname(MANIFEST), { recursive: true });

const manifest = {};
const entries = await readdir(SRC, { recursive: true, withFileTypes: true });

for (const entry of entries) {
  if (!entry.isFile() || !RASTER.test(entry.name)) continue;
  const file = path.join(entry.parentPath, entry.name);
  const key = '/' + path.relative('public', file).split(path.sep).join('/').normalize('NFC');
  try {
    const buffer = await readFile(file);
    const hash = createHash('sha256').update(buffer).digest('hex').slice(0, 12);
    const { autoOrient } = await sharp(buffer).metadata();
    const { width, height } = autoOrient;
    // 元画像より大きいサイズは作らない
    const widths = [...new Set(WIDTHS.map((w) => Math.min(w, width)))];
    const variants = [];
    for (const w of widths) {
      for (const [format, options] of [['avif', { quality: 55 }], ['webp', { quality: 78 }]]) {
        const out = path.join(OUT, `${hash}-${w}.${format}`);
        if (!existsSync(out)) {
          await sharp(buffer).rotate().resize({ width: w }).toFormat(format, options).toFile(out);
        }
      }
      variants.push(w);
    }
    manifest[key] = { hash, width, height, widths: variants };
  } catch (error) {
    // 壊れた画像が1枚あってもサイト全体の公開は止めない(元ファイルをそのまま表示する)
    console.warn(`[画像] 変換できませんでした: ${key} (${error.message})`);
  }
}

await writeFile(MANIFEST, JSON.stringify(manifest, null, 2));
console.log(`[画像] ${Object.keys(manifest).length} 枚を処理しました`);
