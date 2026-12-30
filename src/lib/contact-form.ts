/**
 * お問い合わせフォームの動作。どのデザインでも共通で使う。
 * フォームには id="contact-form"、data-sitekey、data-thanks(完了画面のURL)が必要。
 */
interface Turnstile {
  render(el: HTMLElement, o: Record<string, unknown>): string;
  reset(id?: string): void;
  getResponse(id?: string): string | undefined;
}
const form = document.getElementById('contact-form') as HTMLFormElement;
const error = document.getElementById('form-error')!;
const button = form.querySelector('button')!;
const siteKey = form.dataset.sitekey;
const thanks = form.dataset.thanks!;
let widget: string | undefined;
const turnstile = () => (window as unknown as { turnstile?: Turnstile }).turnstile;

const showError = (message: string) => {
  error.textContent = message;
  error.hidden = !message;
};

// リンク元で選んだ用件・校舎を反映する(例: /contact/?type=brochure&school=nagoya)
const params = new URLSearchParams(location.search);
for (const el of form.querySelectorAll<HTMLInputElement>('[name=type]')) if (el.dataset.key === params.get('type')) el.checked = true;
for (const el of form.querySelectorAll('option')) if (el.dataset.key && el.dataset.key === params.get('school')) el.selected = true;

// 表示速度を落とさないよう、入力を始めた時点でTurnstileを読み込む
let loading = false;
const load = () => {
  if (loading || !siteKey) return;
  loading = true;
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.onload = () => {
    widget = turnstile()?.render(document.getElementById('turnstile')!, { sitekey: siteKey, action: 'contact', language: 'ja', theme: 'light' });
  };
  script.onerror = () => {
    loading = false;
    showError('送信前の確認機能を読み込めませんでした。通信状況を確認して、もう一度お試しください。');
  };
  document.head.append(script);
};
form.addEventListener('focusin', load);
form.addEventListener('pointerdown', load);

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  showError('');
  const messages: [string, string][] = [
    ['name', 'お名前を入力してください。'],
    ['email', 'メールアドレスを正しい形式で入力してください。'],
    ['agree', 'プライバシーポリシーへの同意が必要です。'],
  ];
  let first: HTMLInputElement | undefined;
  const problems = messages.filter(([id]) => {
    const el = document.getElementById(id) as HTMLInputElement;
    const bad = !el.checkValidity() || (el.type !== 'checkbox' && !el.value.trim());
    el.setAttribute('aria-invalid', String(bad));
    if (bad) first ??= el;
    return bad;
  });
  if (problems.length) {
    showError(problems.map(([, m]) => m).join(' '));
    first?.focus();
    return;
  }
  // デモ動作: 通信せずに完了画面だけを表示する
  if (!siteKey) {
    location.href = thanks;
    return;
  }
  if (!turnstile()?.getResponse(widget)) {
    load();
    showError('送信前の確認が完了していません。数秒待ってから、もう一度送信してください。');
    return;
  }
  button.disabled = true;
  button.textContent = '送信しています';
  try {
    const response = await fetch(form.action, { method: 'POST', body: new FormData(form) });
    const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (response.ok && result.ok) {
      location.href = thanks;
      return;
    }
    showError(result.error ?? '送信できませんでした。時間をおいてもう一度お試しいただくか、お電話でお問い合わせください。');
  } catch {
    showError('通信エラーのため送信できませんでした。もう一度お試しいただくか、お電話でお問い合わせください。');
  }
  turnstile()?.reset(widget);
  button.disabled = false;
  button.textContent = 'この内容で送信する';
});

export {};
