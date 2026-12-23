import { STATE_COOKIE, clearState, type Context } from './_shared';

/** 管理画面(同じドメインの親ウィンドウ)だけに結果を渡すページを返す */
function respond(status: 'success' | 'error', content: Record<string, string>, httpStatus = 200): Response {
  const nonce = crypto.randomUUID();
  const message = JSON.stringify(`authorization:github:${status}:${JSON.stringify(content)}`).replace(/</g, '\\u003c');
  const note = status === 'success' ? '認証しました。この画面は自動で閉じます。' : '認証できませんでした。この画面を閉じて、もう一度お試しください。';
  const html = `<!doctype html><html lang="ja"><meta charset="utf-8"><title>GitHub認証</title><p>${note}</p>
<script nonce="${nonce}">
(() => {
  if (!window.opener) return;
  addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.source !== window.opener) return;
    window.opener.postMessage(${message}, location.origin);
  }, { once: true });
  window.opener.postMessage('authorizing:github', location.origin);
})();
</script></html>`;
  return new Response(html, {
    status: httpStatus,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; frame-ancestors 'none'`,
      'Referrer-Policy': 'no-referrer',
      'Set-Cookie': clearState,
    },
  });
}

/** GET /oauth/callback: GitHubから戻ったあと、コードをトークンに交換する */
export const onRequestGet = async ({ request, env }: Context): Promise<Response> => {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const saved = (request.headers.get('Cookie') ?? '')
    .split(/;\s*/)
    .find((c) => c.startsWith(`${STATE_COOKIE}=`))
    ?.slice(STATE_COOKIE.length + 1);

  if (!code || !state || !saved || state !== saved) {
    return respond('error', { message: '認証の有効期限が切れたか、不正な要求です。' }, 400);
  }
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    return respond('error', { message: 'GitHub認証の設定がありません。' }, 503);
  }
  try {
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: `${url.origin}/oauth/callback`,
      }),
    });
    const data = (await response.json()) as { access_token?: string; error?: string };
    if (!data.access_token) {
      console.error('GitHub token exchange failed:', data.error);
      return respond('error', { message: 'GitHubから認証情報を取得できませんでした。' }, 502);
    }
    return respond('success', { token: data.access_token, provider: 'github' });
  } catch (error) {
    console.error('GitHub token exchange error:', error instanceof Error ? error.message : 'unknown');
    return respond('error', { message: 'GitHubに接続できませんでした。' }, 502);
  }
};
