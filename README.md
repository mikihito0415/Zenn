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

## Publication に投稿する (任意)

記事ごとに、個人で出すか Publication (ap_com) に出すかを選べます。

- **個人で出す:** 何もしない (`publication_name` を書かない)
- **Publication に出す:** frontmatter に `publication_name: "ap_com"` を1行足す

```yaml
---
title: "..."
published: true
publication_name: "ap_com"   # この行があると Publication に投稿
---
```

最初から Publication 向けに作るなら `npm run new:article:ap` を使うと、この行が入った状態で記事が作られます。
`publication_name` に `ap_com` 以外の値を書くと `npm run lint` (PR のチェック) で失敗します。

## チェック内容 (`npm run lint`)

- slug が `a-z0-9_-` の 12〜50 文字か
- `title` / `emoji` / `type` / `topics` (1〜5個) / `published` が正しく書けているか
- `publication_name` を書いた場合、`ap_com` になっているか
- `/images/...` の画像が実在するか
- コピペで崩れたリンク (`[.example.com](https://.example.com)` など) がないか
