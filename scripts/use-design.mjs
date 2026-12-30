// 使うデザインを src/generated/design.ts に書き出す。各ページはこのファイル経由でデザインを読み込む。
// 何も指定しなければ「サイト設定」→「デザイン」で選んだもの。開発中は DESIGN=clinic npm run dev のように切り替える。
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const designs = JSON.parse(await readFile('src/designs/designs.json', 'utf8'));

export async function readSettings() {
  const yml = await readFile('src/content/settings/design.yml', 'utf8');
  const value = (key) => new RegExp(`^${key}:\\s*['"]?([\\w-]+)`, 'm').exec(yml)?.[1];
  return { active: value('active') ?? designs[0].id, switcher: value('switcher') === 'true' };
}

export async function useDesign(id) {
  if (!designs.some((d) => d.id === id)) throw new Error(`デザイン「${id}」は src/designs/designs.json にありません`);
  await mkdir('src/generated/empty', { recursive: true });
  await writeFile('src/generated/design.ts', `export const designId: string = '${id}';\nexport * from '@/designs/${id}/index';\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await useDesign(process.env.DESIGN || (await readSettings()).active);
}
