# Zenn

[Zenn](https://zenn.dev/) の記事・本を GitHub で管理するリポジトリです。
`main` にマージすると、Zenn の GitHub 連携によって自動でデプロイされます。

## 構成

```
articles/   記事 (1ファイル = 1記事, ファイル名が slug)
books/      本
images/     記事で使う画像 (本文からは /images/xxx.png で参照)
scripts/    チェック用スクリプト
.github/    GitHub Actions (チェックと公開先の選択)
```

## セットアップ

```sh
npm ci
npm run preview   # http://localhost:8000 でプレビュー
```

## ワークフロー

| ワークフロー | ファイル | いつ動くか | やること |
| --- | --- | --- | --- |
| Check Zenn content | `.github/workflows/check.yml` | PR 作成・更新時 / main へのマージ時 / Publish article の実行後 | `npm run lint` と `zenn list:articles` / `list:books` |
| Publish article | `.github/workflows/publish.yml` | Actions タブから手動で実行 | 公開先 (個人 / APC) を選んで、記事を `published: true` にしてコミット |

`main` はルールセットで保護していて、PR 経由かつ `check` が成功しないとマージできません。

## 記事を書いて公開する流れ

1. ブランチを切る: `git switch -c article/<テーマ>`
2. 記事を作る: `npm run new:article` (`published: false` で作られます)
3. `npm run preview` で確認しながら書く
4. push して PR を作る (`published: false` のまま)
5. 公開先を選ぶ:
   1. GitHub の **Actions** タブ → 左の **Publish article** → **Run workflow**
   2. **Use workflow from** で記事のブランチ (PR のブランチ) を選ぶ
   3. **どこで公開しますか？** で `個人` か `APC (ap_com)` を選ぶ
   4. slug は空のままで OK (main から変更された記事が対象になります)
   5. **Run workflow** を押す
6. ワークフローが記事を `published: true` にし、公開先を設定してブランチにコミット → チェックが走る
7. チェックが通ったら PR を `main` にマージ → Zenn に自動デプロイ

`published: false` のままマージした記事は、Zenn 上では下書きとして保存されます。

### Publish article の注意点

- **`main` では実行できません。** Use workflow from で必ず記事のブランチを選んでください。
- **`main` との差分がないブランチでは slug が必要です。** 下書きとしてマージ済みの記事を後から公開するときは、`main` から新しいブランチを作り、slug (例: `zenn-github-actions-auto-publish`) を入力して実行します。実行後に「Compare & pull request」から PR を作ってマージします。
- **公開先を変えたいときは、もう一度実行すれば上書きされます。**

### 手で公開先を書く場合

frontmatter に `publication_name: "ap_com"` を書くと APC、書かなければ個人です。
最初から APC 向けに作るなら `npm run new:article:ap` を使うと、この行が入った状態で記事が作られます。

## チェック内容 (`npm run lint`)

- slug が `a-z0-9_-` の 12〜50 文字か
- `title` / `emoji` / `type` / `topics` (1〜5個) / `published` が正しく書けているか
- `publication_name` を書いた場合、`ap_com` になっているか
- `/images/...` の画像が実在するか
- コピペで崩れたリンク (`[.example.com](https://.example.com)` など) がないか
