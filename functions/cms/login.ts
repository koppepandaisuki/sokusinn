import { configured, issueSession, sameText, type Context } from './_shared';

const STYLE = `body{margin:0;background:#f8f4ea;color:#26231f;font:16px/1.8 sans-serif}main{max-width:22rem;margin:0 auto;padding:3rem 1.25rem}h1{font-size:1.4rem;margin:0 0 1.5rem}label{display:block;font-weight:bold;margin-top:1.25rem}input{box-sizing:border-box;width:100%;min-height:3.25rem;margin-top:.4rem;padding:.5rem 1rem;border:1px solid #625a50;border-radius:2px;background:#fffdf8;font:inherit}button{width:100%;min-height:3.25rem;margin-top:2rem;border:0;border-radius:2px;background:#214a3e;color:#fff;font:inherit;font-weight:bold;cursor:pointer}:focus-visible{outline:3px solid #a8321f;outline-offset:2px}.error{border-left:4px solid #a8321f;background:#fffdf8;padding:.75rem 1rem}`;

function page(body: string, status = 200, script = ''): Response {
  const nonce = crypto.randomUUID();
  const html = `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>管理画面ログイン</title><style nonce="${nonce}">${STYLE}</style></head><body><main><h1>管理画面ログイン</h1>${body}</main>${script && `<script nonce="${nonce}">${script}</script>`}</body></html>`;
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
      // 同一ドメインへの送信で Origin が null にならないよう same-origin にする
      'Referrer-Policy': 'same-origin',
      'X-Robots-Tag': 'noindex',
    },
  });
}

const form = (error = '', status = 200) =>
  page(
    `${error && `<p class="error" role="alert">${error}</p>`}<form method="post" action="/cms/login"><label for="id">ID</label><input id="id" name="id" autocomplete="username" autocapitalize="none" required autofocus><label for="password">パスワード</label><input id="password" name="password" type="password" autocomplete="current-password" required><button>ログイン</button></form>`,
    status,
  );
const notReady = () => page('<p class="error">ログインの設定が終わっていません。管理者に連絡してください。</p>', 503);

/** GET /cms/login: IDとパスワードの入力画面(管理画面から小さなウィンドウで開かれる) */
export const onRequestGet = ({ env }: Context): Response => (configured(env) ? form() : notReady());

/** POST /cms/login: 確認できたら、管理画面(同じドメインの親ウィンドウ)だけに通行証を渡す */
export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  if (!configured(env)) return notReady();
  if (request.headers.get('Origin') !== new URL(request.url).origin) return form('もう一度ログインしてください。', 403);
  if (Number(request.headers.get('Content-Length') ?? 0) > 4096) return form('入力内容が長すぎます。', 413);

  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return form('もう一度ログインしてください。', 400);
  }
  const checks = await Promise.all([
    sameText(String(data.get('id') ?? '').trim(), env.CMS_USERNAME),
    sameText(String(data.get('password') ?? ''), env.CMS_PASSWORD),
  ]);
  if (checks.includes(false)) {
    // 総当たりを遅らせる
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return form('IDまたはパスワードが違います。', 401);
  }

  const message = JSON.stringify(`authorization:github:success:${JSON.stringify({ token: await issueSession(env), provider: 'github' })}`);
  return page(
    '<p>ログインしました。この画面は自動で閉じます。</p><p>閉じない場合は、<a href="/admin/">管理画面</a>を開いてログインし直してください。</p>',
    200,
    `if(window.opener){addEventListener('message',(e)=>{if(e.origin!==location.origin||e.source!==window.opener)return;window.opener.postMessage(${message},location.origin)},{once:true});window.opener.postMessage('authorizing:github',location.origin)}`,
  );
};
