import { configured, validSession, type Context } from '../_shared';

const GITHUB = 'https://api.github.com';
const PREFIX = '/cms/api';
const REPO = '/repos/koppepandaisuki/sokusinn';
const BRANCH = 'main';
/** 管理画面から変更してよい場所。プログラムや設定は変更させない */
const EDITABLE = ['src/content/', 'public/uploads/'];

const MAIN_REF = `${REPO}/git/refs/heads/${BRANCH}`;
const READABLE = /^\/(git\/(blobs|trees|commits|refs)|contents|branches|commits|compare)(\/|$)/;
const CREATABLE = [`${REPO}/git/blobs`, `${REPO}/git/trees`, `${REPO}/git/commits`];

function allowed(method: string, path: string): boolean {
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    return false;
  }
  if (/\.\.\/|\/\.\.|[\\%]/.test(decoded)) return false;
  if (method === 'GET') return path === '/user' || path === REPO || (path.startsWith(`${REPO}/`) && READABLE.test(path.slice(REPO.length)));
  if (method === 'POST') return CREATABLE.includes(path);
  return method === 'PATCH' && path === MAIN_REF;
}

const refuse = (message: string, status: number) => Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store' } });

interface Comparison {
  status?: string;
  files?: { filename: string; previous_filename?: string }[];
}

/**
 * /cms/api/*: 管理画面とGitHub APIの中継。
 * GitHubのキーはここで付け、ブラウザには渡さない。
 */
export const onRequest = async ({ request, env }: Context): Promise<Response> => {
  if (!configured(env)) return refuse('ログインの設定が終わっていません。', 503);
  const token = /^(?:token|Bearer) (\S+)$/i.exec(request.headers.get('Authorization') ?? '')?.[1] ?? '';
  if (!(await validSession(env, token))) return refuse('ログインの有効期限が切れました。ログインし直してください。', 401);

  const url = new URL(request.url);
  const path = url.pathname.slice(PREFIX.length);
  if (!allowed(request.method, path)) return refuse('この操作は許可されていません。', 403);

  const headers = new Headers({
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    'User-Agent': 'site-cms',
    Accept: request.headers.get('Accept') ?? 'application/vnd.github+json',
  });
  for (const name of ['Content-Type', 'If-None-Match']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  try {
    let body: BodyInit | null = request.body;
    if (request.method === 'PATCH') {
      // 公開の直前に、変更されるファイルがすべて許可した場所にあることを確かめる
      const { sha } = (await request.json().catch(() => ({}))) as { sha?: unknown };
      if (typeof sha !== 'string' || !/^[0-9a-f]{40}$/.test(sha)) return refuse('この操作は許可されていません。', 403);
      const check = await fetch(`${GITHUB}${REPO}/compare/${BRANCH}...${sha}`, {
        headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, 'User-Agent': 'site-cms', Accept: 'application/vnd.github+json' },
      });
      if (!check.ok) return refuse('変更内容を確認できませんでした。もう一度保存してください。', 502);
      const { status, files } = (await check.json()) as Comparison;
      if (status === 'diverged' || status === 'behind') return refuse('Update is not a fast forward', 422);
      // 一覧は300件で打ち切られるため、超えるおそれがあるときは通さない
      const safe =
        Array.isArray(files) &&
        files.length < 300 &&
        files.every((f) => [f.filename, f.previous_filename ?? f.filename].every((name) => EDITABLE.some((dir) => name.startsWith(dir))));
      if (!safe) return refuse('記事と画像以外は変更できません。', 403);
      body = JSON.stringify({ sha, force: false });
    }

    const response = await fetch(`${GITHUB}${path}${url.search}`, { method: request.method, headers, body: request.method === 'GET' ? null : body });
    const out = new Headers({ 'X-Content-Type-Options': 'nosniff' });
    for (const name of ['Content-Type', 'ETag', 'Last-Modified', 'Cache-Control']) {
      const value = response.headers.get(name);
      if (value) out.set(name, value);
    }
    const link = response.headers.get('Link');
    if (link) out.set('Link', link.replaceAll(GITHUB, `${url.origin}${PREFIX}`));
    // GitHub側のキーの期限切れを、編集者のログイン切れと区別する
    if (response.status === 401) return refuse('GitHubのキーが無効です。管理者に連絡してください。', 502);
    return new Response(response.body, { status: response.status, headers: out });
  } catch (error) {
    console.error('cms:', error instanceof Error ? error.message : 'unknown');
    return refuse('GitHubに接続できませんでした。', 502);
  }
};
