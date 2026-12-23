/**
 * 画像URLの解決はすべてこのファイルを通す。
 * R2へ移行するときは MEDIA_BASE にR2の公開ドメインを設定し、
 * scripts/optimize-images.mjs の入出力先をR2に変えればよい。
 */
import images from '@/generated/images.json';

const MEDIA_BASE: string = import.meta.env.PUBLIC_MEDIA_BASE ?? '';

interface ImageInfo { hash: string; width: number; height: number; widths: number[] }
const manifest = images as Record<string, ImageInfo | undefined>;

export const mediaUrl = (src: string) => (src.startsWith('/') ? MEDIA_BASE + src : src);

export function resolveImage(src: string) {
  let key = src;
  try { key = decodeURI(src); } catch { /* 変換できない名前はそのまま使う */ }
  const info = manifest[key.normalize('NFC')];
  if (!info) return { src: mediaUrl(src), sources: [] };
  const srcset = (format: string) =>
    info.widths.map((w) => `${MEDIA_BASE}/_img/${info.hash}-${w}.${format} ${w}w`).join(', ');
  return {
    src: mediaUrl(src),
    width: info.width,
    height: info.height,
    sources: [
      { type: 'image/avif', srcset: srcset('avif') },
      { type: 'image/webp', srcset: srcset('webp') },
    ],
  };
}

const escapeAttr = (v: string) => v.replace(/&(?!#?\w+;)/g, '&amp;').replace(/"/g, '&quot;');

/** コラム本文(Markdown)内の画像を、最適化済み・遅延読み込みの <picture> に置き換える */
export function optimizeHtmlImages(html: string, sizes = '(min-width: 768px) 720px, 100vw') {
  return html.replace(/<img\b[^>]*>/g, (tag) => {
    const src = /\bsrc="([^"]*)"/.exec(tag)?.[1];
    if (!src) return tag;
    const alt = /\balt="([^"]*)"/.exec(tag)?.[1] ?? '';
    const image = resolveImage(src);
    const size = image.width ? ` width="${image.width}" height="${image.height}"` : '';
    const sources = image.sources.map((s) => `<source type="${s.type}" srcset="${s.srcset}" sizes="${sizes}">`).join('');
    return `<picture>${sources}<img src="${escapeAttr(image.src)}" alt="${escapeAttr(alt)}"${size} loading="lazy" decoding="async"></picture>`;
  });
}
