// Recomputes the sha256 hashes of the inline <script> blocks in index.html and writes them into
// the Content-Security-Policy <meta>. Run after editing any inline script:
//     node tools/update-csp.mjs          (rewrites index.html if needed)
//     node tools/update-csp.mjs --check  (exit code 1 if the hashes are out of date)
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'index.html');
const html = readFileSync(file, 'utf8');

// Inline scripts only (no src attribute). The hash covers the exact text between the tags.
// Walk the HTML: skip comments OUTSIDE scripts (so "<script>" written in a comment is ignored),
// but keep script bodies byte-for-byte (they may contain "<!--" inside JS strings).
const hashes = [];
for (let i = 0; i < html.length;) {
  if (html.startsWith('<!--', i)) {
    const end = html.indexOf('-->', i + 4);
    i = end === -1 ? html.length : end + 3;
    continue;
  }
  const open = /^<script\b([^>]*)>/i.exec(html.slice(i, i + 500));
  if (open) {
    const bodyStart = i + open[0].length;
    const close = html.toLowerCase().indexOf('</script', bodyStart);
    if (close === -1) break;
    if (!/\bsrc\s*=/i.test(open[1])) {
      const body = html.slice(bodyStart, close);
      hashes.push(`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`);
    }
    i = close + 9;
    continue;
  }
  i++;
}

const metaRe = /(<meta http-equiv="Content-Security-Policy" content=")([^"]*)(")/;
const meta = html.match(metaRe);
if (!meta) {
  console.error('CSP <meta> not found in index.html');
  process.exit(2);
}
const policy = meta[2].replace(/script-src ([^;]*)/, (_, list) => {
  const kept = list.split(/\s+/).filter((t) => t && !/^'sha256-/.test(t));
  // keep 'self' first, then the hashes, then the allowed hosts
  const self = kept.filter((t) => t === "'self'");
  const rest = kept.filter((t) => t !== "'self'");
  return 'script-src ' + [...self, ...hashes, ...rest].join(' ');
});

if (policy === meta[2]) {
  console.log('CSP hashes are up to date:', hashes.join(' '));
  process.exit(0);
}
if (process.argv.includes('--check')) {
  console.error('CSP hashes are OUT OF DATE. Run: node tools/update-csp.mjs');
  process.exit(1);
}
writeFileSync(file, html.replace(metaRe, `$1${policy}$3`));
console.log('CSP updated:', hashes.join(' '));
