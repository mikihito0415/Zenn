---
title: "Zenn の記事を GitHub で管理して、main にマージしたら公開される流れを作る"
emoji: "🚀"
type: "tech"
topics: ["Zenn", "GitHub", "GitHubActions", "zenncli"]
published: true
---
:::message
この記事は、テスト用に Claude Opus 5.5 に作成させています。
:::

Zenn の記事を GitHub リポジトリで管理していたのですが、ファイルが置いてあるだけで「どうなったら公開されるのか」が曖昧な状態でした。
そこで、**PR を出す → GitHub Actions でチェック → main にマージすると Zenn に反映される** という流れに整理しました。
あわせて、公開するときに **個人で出すか Publication で出すかを GitHub の画面で選べる** ワークフローも作りました。

# 全体の流れ

```mermaid
flowchart LR
    Write["ブランチで記事を書く"] --> PR["PR を作成"]
    PR --> Publish["Publish article で公開先（個人 / Publication）を選ぶ"]
    Publish --> CI["GitHub Actions でチェック"]
    CI -->|OK| Merge["main にマージ"]
    Merge --> Deploy["Zenn の GitHub 連携が自動デプロイ"]
```

ポイントは、**公開（デプロイ）自体は GitHub Actions ではなく Zenn の GitHub 連携が行う** ことです。
Zenn は連携したリポジトリの指定ブランチに push されると、記事を自動で取り込んでくれます。
なので GitHub Actions には「マージしてよい状態か」をチェックする役割だけを持たせました。

# 整理前の状態

* `articles/` に記事が1本あるだけ
* `package.json` も `.gitignore` もなく、ローカルでプレビューできない
* ワークフローなし
* 記事の中にコピペで崩れたリンクが残っていた

最後の点は、例えば次のようなものです。インラインコードの中に自動リンクが入り込んでいました。

```md
`https://<Cognitoドメイン>.auth.<リージョン>[.amazoncognito.com/oauth2/idpresponse](https://.amazoncognito.com/oauth2/idpresponse)`
```

# リポジトリの構成

```
articles/   記事 (1ファイル = 1記事, ファイル名が slug)
books/      本
images/     記事で使う画像 (本文からは /images/xxx.png で参照)
scripts/    チェック用スクリプト
.github/    PR 時のチェック (GitHub Actions)
```

`package.json` には zenn-cli を入れて、よく使うコマンドを scripts にまとめています。

```json:package.json
{
  "scripts": {
    "preview": "zenn preview",
    "new:article": "zenn new:article",
    "new:book": "zenn new:book",
    "lint": "node scripts/validate.mjs"
  },
  "devDependencies": {
    "zenn-cli": "^0.5.20"
  }
}
```

# チェック用スクリプト

zenn-cli には lint のコマンドがないので、Node.js の標準機能だけで小さなチェックスクリプトを書きました。チェックしているのは次の内容です。

* slug（ファイル名）が `a-z0-9_-` の 12〜50 文字か
* frontmatter の `title` / `emoji` / `type` / `topics`（1〜5個）/ `published` が正しく書けているか
* 本文の `/images/...` の画像が実在するか
* コピペで崩れたリンク（URL が `https://.` で始まるもの）がないか

```js:scripts/validate.mjs（抜粋）
if (!/^[a-z0-9_-]{12,50}$/.test(slug)) err(file, "slug は a-z0-9_- の12〜50文字にしてください");
if (!["tech", "idea"].includes(d.type)) err(file, 'type は "tech" か "idea" にしてください');
if (typeof d.published !== "boolean") err(file, "published は true / false にしてください");

// コピペで崩れた自動リンク（コードブロック内の例は対象外）
const text = body.replace(/^(```|~~~)[\s\S]*?^\1/gm, "");
if (/\[[^\]\n]*\]\(https?:\/\/\./.test(text)) err(file, "崩れたリンク (https://. で始まるURL) があります");
```

実際に整理前の記事に対して実行すると、崩れたリンクを検出して失敗してくれました。

```
✗ articles/bb411574d60a2b.md: 崩れたリンク (https://. で始まるURL) があります
```

# GitHub Actions のワークフロー

PR と main への push で、上のスクリプトと `zenn list:articles` を実行します。
`zenn list:articles` は記事を読み込めるかの確認用です。

```yaml:.github/workflows/check.yml
name: Check Zenn content

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7

      - uses: actions/setup-node@v7
        with:
          node-version: 22
          cache: npm

      - run: npm ci

      - name: Validate frontmatter
        run: npm run lint

      - name: List articles and books
        run: |
          npx zenn list:articles
          npx zenn list:books
```

# GitHub と Zenn 側の設定

## 1) Zenn と GitHub リポジトリを連携する

Zenn のダッシュボードの「GitHubからのデプロイ」からリポジトリを連携し、デプロイ対象のブランチを `main` にします。

## 2) main ブランチを保護する

GitHub の Settings → Rules → Rulesets で `main` 向けのルールを作り、次を有効にします。

* Require a pull request before merging
* Require status checks to pass（チェック名: `check`）

これで「チェックが通った PR をマージしたときだけ Zenn に反映される」状態になります。

# 公開先（個人 / Publication）を選んで公開するワークフロー

Zenn には Publication という仕組みがあり、frontmatter に `publication_name` を書くと、個人ではなく Publication の記事として投稿されます。
記事によって「個人で出す」「Publication で出す」を切り替えたかったので、公開するときに GitHub の画面で公開先を選べるワークフローを作りました。

`workflow_dispatch` の `choice` 型の入力を使うと、Run workflow の画面にプルダウンが出ます。

```yaml:.github/workflows/publish.yml（抜粋）
on:
  workflow_dispatch:
    inputs:
      target:
        description: "どこで公開しますか？"
        type: choice
        required: true
        options:
          - 個人
          - APC (ap_com)
      slug:
        description: "記事の slug（空なら main から変更された記事すべて）"
        type: string
        required: false
```

実行すると、選んだブランチの記事の frontmatter を次のように書き換えてコミットします。

* 個人: `published: true` にして、`publication_name` の行を消す
* Publication: `published: true` にして、`publication_name: "ap_com"` を足す

書き換えは Node.js の小さなスクリプトで行っています。

```js:scripts/set-publish.mjs（抜粋）
let lines = m[1].split(/\r?\n/).filter((l) => !/^publication_name:/.test(l));
lines = lines.map((l) => (/^published:/.test(l) ? "published: true" : l));
if (target === "ap_com") {
  const i = lines.findIndex((l) => /^published:/.test(l));
  lines.splice(i + 1, 0, 'publication_name: "ap_com"');
}
```

## ハマりどころ: GITHUB_TOKEN の push ではチェックが走らない

ワークフローの中で `GITHUB_TOKEN` を使って push したコミットでは、`pull_request` などのイベントで他のワークフローが起動しません（ワークフローの無限ループを防ぐための GitHub の仕様です）。
そのままだと、main の保護で必須にしているチェックが新しいコミットに付かず、PR をマージできなくなります。

ただし `workflow_dispatch` は例外で、`GITHUB_TOKEN` からでも起動できます。
そこでチェック用のワークフローに `workflow_dispatch` を足しておき、push のあとに `gh workflow run` で起動するようにしました。

```yaml:.github/workflows/publish.yml（抜粋）
permissions:
  contents: write
  actions: write

# ...
      - name: チェックを起動
        env:
          GH_TOKEN: ${{ github.token }}
        run: gh workflow run check.yml --ref "$GITHUB_REF_NAME"
```

## 使ってみての注意点

* **main では実行できないようにしています。** main は PR 必須にしているので、ワークフローから直接 push できません。Use workflow from で記事のブランチを選び忘れると、最初のステップでエラーにしています。
* **main との差分がないブランチでは slug の指定が必要です。** slug を空にすると「main から変更された記事」を対象にするため、下書きとしてマージ済みの記事を後から公開する場合などは、slug を入力します。
* **公開先を変えたいときは、もう一度実行すれば上書きされます。** 個人 → Publication に変えるなど、マージ前ならやり直せます。

# 記事を書く流れ

1. ブランチを切る: `git switch -c article/<テーマ>`
2. `npm run new:article` で記事を作る（`published: false` で作られます）
3. `npm run preview` で確認しながら書く
4. PR を作る
5. Actions → **Publish article** → **Run workflow** で、記事のブランチと公開先（個人 / Publication）を選んで実行
6. チェックが通ったら main にマージ
7. Zenn に自動デプロイされる

`published: false` のままマージした記事は Zenn 上で下書きとして保存されるので、「書きかけを main に入れておく」こともできます。

# まとめ

* 公開そのものは Zenn の GitHub 連携に任せ、GitHub Actions はマージ前のチェックに使う
* main を保護して PR 経由にすることで、「マージ = 公開」の流れになる
* zenn-cli に lint はないので、frontmatter や崩れたリンクは小さなスクリプトでチェックする
* 公開先（個人 / Publication）は `workflow_dispatch` の `choice` 入力で選べるようにした

この記事自体も、この流れで「個人」を選んで公開しています。

# 参照

* [Zenn - GitHubリポジトリでZennのコンテンツを管理する](https://zenn.dev/zenn/articles/connect-to-github)
* [Zenn - Zenn CLIをインストールする](https://zenn.dev/zenn/articles/install-zenn-cli)
* [Zenn - Zenn CLIで記事・本を管理する方法](https://zenn.dev/zenn/articles/zenn-cli-guide)
* [GitHub Docs - GITHUB_TOKEN を使ってワークフローをトリガーする](https://docs.github.com/ja/actions/using-workflows/triggering-a-workflow#triggering-a-workflow-from-a-workflow)
