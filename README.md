# 中国足心道療術学院 公式サイト

Astro(静的出力)+ Cloudflare Pages + Decap CMS のサイトです。ページはすべてビルド時に作られ、サーバー処理は「CMSのログイン」と「お問い合わせ送信」だけです。

> **現在はデモ版です。** https://sokusinn.pages.dev/ で、現行サイト(sokusinn.com)とは別に公開しています。検索結果には出ない設定で、お問い合わせフォームは操作を試せるだけで送信されません。

- [編集者向けの使い方](#編集者向けの使い方)
- [公開前チェックリスト](#公開前チェックリスト)
- [セットアップ(開発者向け)](#セットアップ開発者向け)
- [Cloudflare Pages の設定](#cloudflare-pages-の設定)
- [GitHub OAuth の設定](#github-oauth-の設定)
- [お問い合わせフォームの設定](#お問い合わせフォームの設定)

---

## 編集者向けの使い方

### ログイン

1. `https://(サイトのドメイン)/admin/` を開きます。
2. 「GitHub でログインする」を押し、GitHubアカウントで許可します。

編集者には1人ずつGitHubアカウントが必要です。管理者が、このリポジトリの「Settings」→「Collaborators」から招待し、書き込み権限を付けてください。

### どこで何を編集するか

| 直したいもの | 管理画面の場所 |
|---|---|
| コラム記事 | コラム |
| トップや各ページの見出し・文章・画像 | 固定ページ |
| コースと料金、校舎、卒業生の声、よくある質問 | コース・校舎・声・質問 |
| 電話番号、SNS、メニュー、お知らせバナー、カテゴリ・タグ | サイト設定 |

### 保存と公開

- 画面上部の「公開」→「公開する」を押すと保存され、**数分後**にサイトへ反映されます。
- コラムは「公開の状態」が「下書き」の間、サイトに表示されません。
- 公開日が未来の記事は、その日以降に**次の更新があったとき**に表示されます。日付になっただけでは自動で公開されません。
- コース、校舎、声、質問は、項目の上部をつまんで上下に動かすと並び替えられます。
- 1回の保存で、サイトの作り直しが1回動きます。無料枠は月500回なので、まとめて直してから保存してください。
- 何度か待っても反映されないときは、入力内容にエラーがあり更新が止まっている可能性があります(直前のサイトはそのまま表示されます)。開発者に連絡してください。

### 守っていただきたいこと

- **「治る」「効く」「効果抜群」など、医療効果を断定する表現は使わない。** 「〜を目指します」「〜とされています」のように書きます。
- **リポジトリは公開設定のため、保存した内容は下書きや非表示のものも含めて第三者が見られます。** 削除しても履歴に残ります。掲載許可を得ていない実名・写真や、個人情報を保存しないでください。
- 写真には、内容がわかる「画像の説明」を付けてください。スマホで撮った写真には位置情報が含まれることがあります。撮影情報を消してからアップロードしてください。
- 「URL用の名前」は、公開後に変えると以前のURLが開けなくなります。

---

## 公開前チェックリスト

- [ ] `npm run check:content` で「ダミー」の残りが0件になっている
- [ ] 特定商取引法に基づく表記、プライバシーポリシーを確認した
- [ ] 卒業生の声を、許可を得た内容に差し替えた
- [ ] 見本のコラム記事を削除した
- [ ] お知らせバナーの「デモ版です」を外した
- [ ] お問い合わせフォームの送信テストをした
- [ ] 素材写真(Adobe Stock)のライセンスを確認した
- [ ] 管理画面の「サイト設定」→「検索エンジン・SNSの初期設定」で「検索エンジンに公開する」をオンにした

---

## セットアップ(開発者向け)

Node.js 22.23.4 以上が必要です。

```bash
npm install
```

```bash
npm run dev
```

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバー(http://localhost:4321) |
| `npm run build` | 画像の最適化、内容の点検、型チェック、ビルド(`dist/`) |
| `npm run preview` | ビルド結果の表示(Functionsは動きません) |
| `npm run check:content` | ダミーの残りと、効果を断定する表現の一覧 |

### 構成

```
functions/oauth/      CMSのGitHubログイン
functions/api/        お問い合わせ送信(Turnstile検証+メール通知)
public/admin/         Decap CMS(config.yml が入力項目の定義)
public/uploads/       CMSの画像
scripts/              画像の最適化、内容の点検
src/content.config.ts コンテンツの型と入力チェック
src/content/          サイトの文章・データ
src/lib/              コンテンツ取得、画像URL、構造化データ
```

- **入力項目を増減するとき**は、`public/admin/config.yml` と `src/content.config.ts` の両方を直します。
- **画像**はビルド時に `public/uploads` から WebP / AVIF を作ります。画像ライブラリは直下のファイルだけを表示するため、サブフォルダは作らないでください。
- **R2へ移行するとき**は、画像をR2に置き、`PUBLIC_MEDIA_BASE` に公開ドメインを設定します。URLの解決は `src/lib/media.ts` に集約しています。`scripts/optimize-images.mjs` の入出力先の変更も必要です。
- **Decap CMSを更新するとき**は、`public/admin/index.html` のバージョンと `integrity` の両方を直します。値は次のコマンドで求めます(`3.20.0` は新しい番号に変更)。

```bash
curl -s https://unpkg.com/decap-cms@3.20.0/dist/decap-cms.js | openssl dgst -sha384 -binary | base64
```

---

## Cloudflare Pages の設定

Cloudflareのダッシュボードで「Workers & Pages」→「Create」→「Pages」→「Connect to Git」からこのリポジトリを選び、次のように設定します。

| 項目 | 値 |
|---|---|
| Production branch | `main` |
| Framework preset | Astro |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node.js | `.node-version` で自動指定(22.23.4) |

「Settings」→「Variables and Secrets」に次を登録します。登録後は再デプロイが必要です。

| 名前 | 種類 | 内容 |
|---|---|---|
| `SITE_URL` | 変数 | 独自ドメインへ切り替えるときだけ設定(例: `https://sokusinn.com`)。未設定なら `https://sokusinn.pages.dev` |
| `GITHUB_CLIENT_ID` | 変数 | GitHub OAuth App の Client ID |
| `GITHUB_CLIENT_SECRET` | シークレット | GitHub OAuth App の Client secret |
| `PUBLIC_TURNSTILE_SITE_KEY` | 変数 | Turnstile のサイトキー |
| `TURNSTILE_SECRET_KEY` | シークレット | Turnstile のシークレットキー |
| `CF_ACCOUNT_ID` | 変数 | Cloudflare のアカウントID |
| `EMAIL_API_TOKEN` | シークレット | メール送信権限だけを付けたAPIトークン |
| `CONTACT_TO` | 変数 | 通知を受け取るメールアドレス(確認済みの宛先) |
| `CONTACT_FROM` | 変数 | 差出人(Email Service に登録したドメインのアドレス) |

秘密の値をリポジトリに書かないでください。

### 独自ドメインへの切り替え

`pages.dev` のURLで確認が終わってから、「Custom domains」で `sokusinn.com` を追加し、`SITE_URL` を登録して再デプロイします。`public/admin/config.yml` の `site_url` と `display_url` も直します。DNSを切り替えると現在のWordPressサイトは表示されなくなります。旧サイトの会員ページ、師範ページ、全国の療術院一覧は新サイトに含まれていないため、**切り替え前に扱いを決めてください**。

---

## GitHub OAuth の設定

1. GitHubの「Settings」→「Developer settings」→「OAuth Apps」→「New OAuth App」を開きます。
2. 次のように入力します。

   | 項目 | 値 |
   |---|---|
   | Application name | 中国足心道療術学院 CMS(任意) |
   | Homepage URL | `https://(サイトのドメイン)` |
   | Authorization callback URL | `https://(サイトのドメイン)/oauth/callback` |

3. 「Generate a new client secret」でシークレットを作り、Client ID とともに Cloudflare Pages に登録して再デプロイします。

- 登録できる戻り先(callback URL)は1つです。`pages.dev` から独自ドメインに切り替えるときは、上の2つのURLも直してください。
- プレビュー用のURL(ブランチごとのURL)からはログインできません。
- リポジトリを非公開にした場合は、`public/admin/config.yml` の `auth_scope` を `repo` に変えます。

---

## お問い合わせフォームの設定

`PUBLIC_TURNSTILE_SITE_KEY` を登録するまで、フォームはデモ動作です。入力チェックと完了画面は試せますが、内容はどこにも送信・保存されません。

1. **Turnstile**: ダッシュボードの「Turnstile」でウィジェットを作り、`pages.dev` のドメインと `sokusinn.com` をホスト名に登録します。
2. **通知先**: 「Email Service」→「Email Routing」→「Destination Addresses」に通知先を追加し、届いた確認メールのリンクを押します。
3. **差出人のドメイン**: 「Email Service」で送信ドメインを登録します。DNSがCloudflareで管理されているドメインが必要です。
4. **APIトークン**: メール送信の権限だけを付けて作成します。
5. 上の表の値を登録し、再デプロイしてから、実際に送信して届くことを確認します。

無料プランで送れるのは確認済みの宛先だけです。そのため、お客様への自動返信はありません。送信内容は通知メールにだけ残り、サイト側には保存されません。
