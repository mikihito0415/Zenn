// Zenn の記事・本の frontmatter と画像パスをチェックするスクリプト
// 使い方: node scripts/validate.mjs
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

// Publication に投稿するときに使える publication_name
const PUBLICATIONS = ["ap_com"];

const errors = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);

function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_]+):\s*(.*?)\s*(#.*)?$/);
    if (!kv) continue;
    let v = kv[2];
    if (/^".*"$/.test(v) || /^'.*'$/.test(v)) v = v.slice(1, -1);
    else if (v === "true" || v === "false") v = v === "true";
    else if (/^\[.*\]$/.test(v))
      v = v.slice(1, -1).split(",").map((s) => s.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
    data[kv[1]] = v;
  }
  return { data, body: text.slice(m[0].length) };
}

function checkBody(file, body) {
  // 画像パス /images/... が実在するか
  for (const [, p] of body.matchAll(/\]\((\/images\/[^)\s]+)/g)) {
    if (!existsSync(join(".", p))) err(file, `画像が見つかりません: ${p}`);
  }
  // コピペで崩れた自動リンク（例: [.example.com/](https://.example.com/)）
  // コードブロック内の例は対象外
  const text = body.replace(/^(```|~~~)[\s\S]*?^\1/gm, "");
  if (/\[[^\]\n]*\]\(https?:\/\/\./.test(text)) err(file, "崩れたリンク (https://. で始まるURL) があります");
}

// articles
if (existsSync("articles")) {
  for (const name of readdirSync("articles").filter((f) => f.endsWith(".md"))) {
    const file = `articles/${name}`;
    const slug = name.replace(/\.md$/, "");
    if (!/^[a-z0-9_-]{12,50}$/.test(slug)) err(file, "slug は a-z0-9_- の12〜50文字にしてください");
    const fm = parseFrontmatter(readFileSync(file, "utf8"));
    if (!fm) { err(file, "frontmatter がありません"); continue; }
    const d = fm.data;
    if (!d.title) err(file, "title が空です");
    if (!d.emoji) err(file, "emoji が空です");
    if (!["tech", "idea"].includes(d.type)) err(file, 'type は "tech" か "idea" にしてください');
    if (!Array.isArray(d.topics) || d.topics.length === 0) err(file, "topics を1つ以上指定してください");
    else if (d.topics.length > 5) err(file, "topics は5つまでです");
    if (typeof d.published !== "boolean") err(file, "published は true / false にしてください");
    if (d.published_at && !/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/.test(d.published_at))
      err(file, 'published_at は "YYYY-MM-DD HH:mm" 形式にしてください');
    if ("publication_name" in d && !PUBLICATIONS.includes(d.publication_name))
      err(file, `publication_name は ${PUBLICATIONS.map((p) => `"${p}"`).join(" / ")} を指定してください（個人で出すなら行ごと削除）`);
    checkBody(file, fm.body);
  }
}

// books
if (existsSync("books")) {
  for (const book of readdirSync("books", { withFileTypes: true }).filter((e) => e.isDirectory())) {
    const dir = `books/${book.name}`;
    if (!existsSync(`${dir}/config.yaml`)) err(dir, "config.yaml がありません");
    for (const ch of readdirSync(dir).filter((f) => f.endsWith(".md"))) {
      const fm = parseFrontmatter(readFileSync(`${dir}/${ch}`, "utf8"));
      if (!fm || !fm.data.title) err(`${dir}/${ch}`, "チャプターの title がありません");
      else checkBody(`${dir}/${ch}`, fm.body);
    }
  }
}

if (errors.length) {
  console.error(errors.map((e) => `✗ ${e}`).join("\n"));
  process.exit(1);
}
console.log("✓ すべてのチェックに通りました");
