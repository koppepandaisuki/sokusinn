interface Env {
  TURNSTILE_SECRET_KEY?: string;
  CF_ACCOUNT_ID?: string;
  EMAIL_API_TOKEN?: string;
  CONTACT_TO?: string;
  CONTACT_FROM?: string;
}
interface Context {
  request: Request;
  env: Env;
}

const FIELDS = [
  ['type', 'ご用件', 100],
  ['name', 'お名前', 100],
  ['email', 'メールアドレス', 200],
  ['phone', '電話番号', 30],
  ['address', 'ご住所', 300],
  ['school', 'ご希望の校舎', 100],
  ['message', 'お問い合わせ内容', 4000],
] as const;
type Field = (typeof FIELDS)[number][0];

const reply = (body: { ok: boolean; error?: string }, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (error: string, status: number) => reply({ ok: false, error }, status);
const RETRY = '送信できませんでした。時間をおいてもう一度お試しいただくか、お電話でお問い合わせください。';

/** POST /api/contact: Turnstileを検証し、本部宛てに通知メールを送る。内容はどこにも保存しない */
export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  const { TURNSTILE_SECRET_KEY, CF_ACCOUNT_ID, EMAIL_API_TOKEN, CONTACT_TO, CONTACT_FROM } = env;
  if (!TURNSTILE_SECRET_KEY || !CF_ACCOUNT_ID || !EMAIL_API_TOKEN || !CONTACT_TO || !CONTACT_FROM) {
    console.error('contact: 環境変数が不足しています');
    return fail('フォームは準備中です。お電話でお問い合わせください。', 503);
  }
  if (request.headers.get('Origin') !== new URL(request.url).origin) return fail(RETRY, 403);
  if (Number(request.headers.get('Content-Length') ?? 0) > 65536) return fail('入力内容が長すぎます。', 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(RETRY, 400);
  }
  const get = (key: string) => {
    const value = form.get(key);
    return typeof value === 'string' ? value.trim() : '';
  };

  // 人には見えない欄。入力されていれば自動送信とみなし、成功したように見せて破棄する
  if (get('website')) return reply({ ok: true });

  const values = {} as Record<Field, string>;
  for (const [key, label, max] of FIELDS) {
    const value = get(key);
    if (value.length > max) return fail(`「${label}」は${max}文字以内で入力してください。`, 400);
    // 本文以外は改行などの制御文字を取り除く(メールの件名への混入を防ぐ)
    values[key] = key === 'message' ? value : value.replace(/[\u0000-\u001f\u007f]+/g, ' ');
  }
  if (!values.type || !values.name) return fail('必須項目を入力してください。', 400);
  if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(values.email)) return fail('メールアドレスを正しい形式で入力してください。', 400);
  if (get('agree') !== 'yes') return fail('プライバシーポリシーへの同意が必要です。', 400);

  try {
    const verify = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: TURNSTILE_SECRET_KEY,
        response: get('cf-turnstile-response'),
        remoteip: request.headers.get('CF-Connecting-IP') ?? undefined,
      }),
    });
    const result = (await verify.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (!result.success) {
      console.warn('contact: Turnstile rejected', result['error-codes']);
      return fail('送信前の確認に失敗しました。もう一度送信してください。', 403);
    }

    const text = FIELDS.map(([key, label]) => `■ ${label}\n${values[key] || '(未入力)'}`).join('\n\n');
    const sent = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/email/sending/send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${EMAIL_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: CONTACT_TO,
        from: CONTACT_FROM,
        reply_to: values.email,
        subject: `【サイト】${values.type}: ${values.name} 様`,
        text: `サイトのフォームから送信がありました。\nこのメールに返信すると、お客様に直接届きます。\n\n${text}\n`,
      }),
    });
    const mail = (await sent.json()) as {
      success?: boolean;
      errors?: { code: number; message: string }[];
      result?: { delivered?: string[]; queued?: string[] };
    };
    const accepted = (mail.result?.delivered?.length ?? 0) + (mail.result?.queued?.length ?? 0) > 0;
    if (!sent.ok || !mail.success || !accepted) {
      console.error('contact: email failed', sent.status, mail.errors);
      return fail(RETRY, 502);
    }
    return reply({ ok: true });
  } catch (error) {
    console.error('contact:', error instanceof Error ? error.message : 'unknown');
    return fail(RETRY, 502);
  }
};
