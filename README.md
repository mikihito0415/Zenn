# Zenn

[Zenn](https://zenn.dev/) の記事・本を GitHub で管理するリポジトリです。
`main` にマージすると、Zenn の GitHub 連携によって自動でデプロイされます。

## 構成

```
articles/   記事 (1ファイル = 1記事, ファイル名が slug)
books/      本
images/     記事で使う画像 (本文からは /images/xxx.png で参照)
scripts/    チェック用スクリプト
.github/    PR 時のチェック (GitHub Actions)
```

## セットアップ

```sh
npm ci
npm run preview   # http://localhost:8000 でプレビュー
```

## 記事を書く流れ

1. ブランチを切る: `git switch -c article/<テーマ>`
2. 記事を作る: `npm run new:article` (`published: false` で作られます)
3. `npm run preview` で確認しながら書く
4. 公開するときは frontmatter を `published: true` にする
5. PR を作る → GitHub Actions のチェックが通ったら `main` にマージ
6. マージされると Zenn に自動デプロイ

`published: false` のままマージした記事は、Zenn 上では下書きとして保存されます。

## 公開先を選んで公開する (個人 / APC)

記事を `published: false` で書いて PR を作ったあと、GitHub の画面から公開先を選べます。

1. GitHub の **Actions** タブ → 左の **Publish article** → **Run workflow**
2. **Use workflow from** で記事のブランチ (PR のブランチ) を選ぶ
3. **どこで公開しますか？** で `個人` か `APC (ap_com)` を選ぶ
4. slug は空のままで OK (main から変更された記事が対象になります)
5. **Run workflow** を押す

ワークフローが記事を `published: true` にし、APC を選んだ場合は `publication_name: "ap_com"` を、個人を選んだ場合はその行を消してブランチにコミットします。
チェックが通ったら PR をマージすると、Zenn に公開されます。

手で書く場合は、frontmatter に `publication_name: "ap_com"` を書くと APC、書かなければ個人です。
最初から APC 向けに作るなら `npm run new:article:ap` を使うと、この行が入った状態で記事が作られます。

## チェック内容 (`npm run lint`)

- slug が `a-z0-9_-` の 12〜50 文字か
- `title` / `emoji` / `type` / `topics` (1〜5個) / `published` が正しく書けているか
- `publication_name` を書いた場合、`ap_com` になっているか
- `/images/...` の画像が実在するか
- コピペで崩れたリンク (`[.example.com](https://.example.com)` など) がないか
