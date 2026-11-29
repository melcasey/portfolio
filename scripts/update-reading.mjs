// Reads the "Currently Reading" box from a public Goodreads profile and writes reading.json.
// (Goodreads' RSS feeds aren't available for every account, so this uses the profile page.)
// Runs in GitHub Actions (Node 20+, no dependencies). Usage:
//   GOODREADS_USER_ID=18822228 node scripts/update-reading.mjs
import { readFile, writeFile } from "node:fs/promises";

const id = process.env.GOODREADS_USER_ID;
if (!id) {
  console.error("Set GOODREADS_USER_ID (the number in your Goodreads profile URL).");
  process.exit(1);
}

const res = await fetch(`https://www.goodreads.com/user/show/${id}`, {
  headers: { "User-Agent": "Mozilla/5.0 (personal-site reading widget)" },
});
if (!res.ok) {
  console.error(`Goodreads responded ${res.status}`);
  process.exit(1);
}

export function parseCurrentlyReading(html) {
  const start = html.search(/is Currently Reading<\/a><\/h2>/i);
  if (start < 0) return [];
  const end = html.indexOf("bigBoxBottom", start);
  const box = html.slice(start, end < 0 ? undefined : end);

  const decode = (s) =>
    s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();

  return box
    .split(/<div class="Updates/)
    .slice(1)
    .map((block) => {
      const title = block.match(/class="bookTitle" href="([^"]+)">([^<]+)</);
      const author = block.match(/class="authorName"[^>]*>([^<]+)</);
      const cover = block.match(/<img[^>]+src="([^"]+)"/);
      if (!title) return null;
      return {
        title: decode(title[2]).replace(/\s*\(.*?#\d+\)$/, ""), // drop "(Series, #3)"
        author: author ? decode(author[1]) : "",
        cover: cover ? cover[1].replace(/\._S[XY]\d+_\./, "._SX240_.") : "",
        url: `https://www.goodreads.com${title[1]}`,
      };
    })
    .filter(Boolean);
}

const books = parseCurrentlyReading(await res.text());

const prev = await readFile("reading.json", "utf8").then(JSON.parse).catch(() => ({}));
if (JSON.stringify(prev.books) === JSON.stringify(books)) {
  console.log("No change.");
  process.exit(0);
}

await writeFile(
  "reading.json",
  JSON.stringify({ updated: new Date().toISOString(), shelf: `https://www.goodreads.com/review/list/${id}?shelf=currently-reading`, books }, null, 2) + "\n"
);
console.log(`Saved ${books.length} book(s).`);
