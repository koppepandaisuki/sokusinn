export interface Env {
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
}
export interface Context {
  request: Request;
  env: Env;
}
export const STATE_COOKIE = '__Host-cms_oauth_state';
export const clearState = `${STATE_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
