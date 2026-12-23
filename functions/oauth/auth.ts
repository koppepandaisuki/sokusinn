import { STATE_COOKIE, type Context } from './_shared';

/** GET /oauth/auth: GitHubの認証画面へ移動する */
export const onRequestGet = ({ request, env }: Context): Response => {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    return new Response('GitHub認証の設定(GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET)がありません。', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  const url = new URL(request.url);
  // 必要以上の権限を要求されないよう、使える権限を限定する
  const scope = url.searchParams.get('scope') === 'repo' ? 'repo' : 'public_repo';
  const state = crypto.randomUUID();
  const target = new URL('https://github.com/login/oauth/authorize');
  target.search = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: `${url.origin}/oauth/callback`,
    scope,
    state,
  }).toString();
  return new Response(null, {
    status: 302,
    headers: {
      Location: target.href,
      'Cache-Control': 'no-store',
      'Set-Cookie': `${STATE_COOKIE}=${state}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax`,
    },
  });
};
