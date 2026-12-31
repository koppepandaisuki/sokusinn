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

/** 上部・下部のメニュー。公開中のコラムや卒業生の声が1件もない間は、空のページへの項目を出さない */
export async function getNavigation() {
  const { header, footer } = await single('navigation');
  const empty = [
    (await getColumns()).length === 0 && '/column/',
    (await getVoices()).length === 0 && '/voice-of-students/',
  ].filter((url) => url !== false);
  const filled = (items: typeof header) => items.filter((n) => !empty.some((url) => n.url.startsWith(url)));
  return { header: filled(header), footer: filled(footer) };
}

/** 公開済み・公開日が過ぎたコラムを新しい順で返す */
export async function getColumns() {
  // 公開日は日本時間の0時として扱う(日付だけの値はUTCの0時になるため9時間ずらす)
  const now = Date.now() + 9 * 60 * 60 * 1000;
  const posts = await getCollection('columns', ({ data }) => data.status === 'published' && data.date.getTime() <= now);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

const REGIONS: [string, string[]][] = [
  ['北海道', ['北海道']],
  ['東北', ['青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県']],
  ['関東', ['茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県']],
  ['中部', ['新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県']],
  ['近畿', ['三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県']],
  ['中国・四国', ['鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県']],
  ['九州・沖縄', ['福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県']],
];
/** 校舎を地方ごとにまとめる。該当のない地方は省き、都道府県名が一覧にないものは「その他」に入れる */
export function groupByRegion(schools: School[]) {
  const known = new Set(REGIONS.flatMap(([, p]) => p));
  return [
    ...REGIONS.map(([name, p]) => ({ name, schools: schools.filter((s) => p.includes(s.prefecture)) })),
    { name: 'その他', schools: schools.filter((s) => !known.has(s.prefecture)) },
  ].filter((r) => r.schools.length > 0);
}

export type Course = Awaited<ReturnType<typeof getCourses>>[number];
export type School = Awaited<ReturnType<typeof getSchools>>[number];
export type Voice = Awaited<ReturnType<typeof getVoices>>[number];
export type Column = Awaited<ReturnType<typeof getColumns>>[number];

export const formatDate = (d: Date) =>
  new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Tokyo' }).format(d);

/** 2026.12.23 の形。一覧や表など、短く見せたい場所で使う */
export const formatDateShort = (d: Date) => d.toISOString().slice(0, 10).replaceAll('-', '.');

/** 空行で段落に分ける。1つの改行はそのまま改行として表示する */
export const paragraphs = (value: string) => value.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
