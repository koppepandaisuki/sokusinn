export interface Env {
  CMS_USERNAME?: string;
  CMS_PASSWORD?: string;
  GITHUB_TOKEN?: string;
}
export interface Context {
  request: Request;
  env: Env;
}
type Ready = Required<Env>;

/** ログインの有効時間 */
const LIFETIME = 12 * 60 * 60 * 1000;
const encoder = new TextEncoder();

export const configured = (env: Env): env is Ready => Boolean(env.CMS_USERNAME && env.CMS_PASSWORD && env.GITHUB_TOKEN);

/** 署名用の鍵。パスワードかGitHubのキーを変えると、発行済みの通行証はすべて無効になる */
const signingKey = (env: Ready) =>
  crypto.subtle.importKey(
    'raw',
    encoder.encode(JSON.stringify([env.GITHUB_TOKEN, env.CMS_USERNAME, env.CMS_PASSWORD])),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );

export async function issueSession(env: Ready, now = Date.now()): Promise<string> {
  const expires = String(now + LIFETIME);
  const signature = await crypto.subtle.sign('HMAC', await signingKey(env), encoder.encode(expires));
  return `${expires}.${[...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export async function validSession(env: Ready, token: string, now = Date.now()): Promise<boolean> {
  const match = /^(\d{13})\.([0-9a-f]{64})$/.exec(token);
  if (!match || Number(match[1]) <= now) return false;
  const signature = Uint8Array.from(match[2].match(/../g)!, (h) => parseInt(h, 16));
  return crypto.subtle.verify('HMAC', await signingKey(env), signature, encoder.encode(match[1]));
}

/** 比較にかかる時間から内容を推測されないように比べる */
export async function sameText(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([a, b].map(async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(s)))));
  return x.reduce((diff, byte, i) => diff | (byte ^ y[i]), 0) === 0;
}
