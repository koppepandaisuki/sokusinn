import { getCollection, type CollectionEntry, type CollectionKey } from 'astro:content';

/** 1ファイルだけのコレクション(固定ページ・一覧・設定)の中身を返す */
export async function single<K extends CollectionKey>(name: K): Promise<CollectionEntry<K>['data']> {
  const [entry] = await getCollection(name);
  if (!entry) throw new Error(`コンテンツ「${name}」のファイルが見つかりません`);
  return entry.data;
}

export const getCourses = async () => (await single('courses')).items.filter((i) => i.published);
export const getSchools = async () => (await single('schools')).items.filter((i) => i.published);
export const getFaq = async () => (await single('faq')).items.filter((i) => i.published);
/** 掲載許可の確認が済んでいない声は、公開にしても表示しない */
export const getVoices = async () => (await single('voices')).items.filter((i) => i.published && i.consent);

/** 公開済み・公開日が過ぎたコラムを新しい順で返す */
export async function getColumns() {
  // 公開日は日本時間の0時として扱う(日付だけの値はUTCの0時になるため9時間ずらす)
  const now = Date.now() + 9 * 60 * 60 * 1000;
  const posts = await getCollection('columns', ({ data }) => data.status === 'published' && data.date.getTime() <= now);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export type Course = Awaited<ReturnType<typeof getCourses>>[number];
export type School = Awaited<ReturnType<typeof getSchools>>[number];
export type Voice = Awaited<ReturnType<typeof getVoices>>[number];
export type Column = Awaited<ReturnType<typeof getColumns>>[number];

export const formatDate = (d: Date) =>
  new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Tokyo' }).format(d);

/** 空行で段落に分ける。1つの改行はそのまま改行として表示する */
export const paragraphs = (value: string) => value.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
