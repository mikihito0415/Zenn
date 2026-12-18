// 記事を公開状態にし、公開先（個人 / Publication）を frontmatter に反映するスクリプト
// 使い方: node scripts/set-publish.mjs <personal|ap_com> <articles/xxx.md ...>
import { readFileSync, writeFileSync } from "node:fs";

const [target, ...files] = process.argv.slice(2);
if (!["personal", "ap_com"].includes(target) || files.length === 0) {
  console.error("使い方: node scripts/set-publish.mjs <personal|ap_com> <articles/xxx.md ...>");
  process.exit(1);
}

for (const file of files) {
  const text = readFileSync(file, "utf8");
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) {
    console.error(`✗ ${file}: frontmatter がありません`);
    process.exit(1);
  }
  let lines = m[1].split(/\r?\n/).filter((l) => !/^publication_name:/.test(l));
  if (!lines.some((l) => /^published:/.test(l))) lines.push("published: true");
  lines = lines.map((l) => (/^published:/.test(l) ? "published: true" : l));
  if (target === "ap_com") {
    const i = lines.findIndex((l) => /^published:/.test(l));
    lines.splice(i + 1, 0, 'publication_name: "ap_com"');
  }
  writeFileSync(file, `---\n${lines.join("\n")}\n---` + text.slice(m[0].length));
  console.log(`✓ ${file}: published: true / 公開先: ${target === "ap_com" ? "APC (ap_com)" : "個人"}`);
}
