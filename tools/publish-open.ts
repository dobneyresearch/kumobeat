// The open part of the build (2 Dec, the author: "add the open license… with access to the CLAUDE.md and core architecture documentation
// into the dist/ version so I can invite people to try Kumobeat both driving it, and potentially updating and modifying it with their own
// version of Claude"). After `npm run build`: dist/open/ holds the documents as pages and the licence, and links to the source on GitHub,
// at the commit built ("I'll also put it up on Github, so I don't think it needs a .zip… just a github link"). The AGPL asks that people
// using it over a network can get its source: push the commit before uploading the build.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { markdown } from './md';

/** The documents published, in the order shown, with a line on each. */
const DOCS: [file: string, title: string, what: string][] = [
  ['README.md', 'Read me', 'What Kumobeat is and how to take it on your own journey with your own Claude'],
  ['NOTICE.md', 'Licence and credit', 'The terms in plain words: keep it open, give credit back'],
  ['CLAUDE.md', 'Working notes for Claude', 'What Claude reads first: the house rules, where the music is, and one listener’s taste'],
  ['ARCHITECTURE.md', 'Architecture', 'How the code is laid out, from the composer to the sound'],
  ['STATUS.md', 'Status', 'Where things are, what works, what nobody has heard yet'],
  ['DIRECTIONS.md', 'Directions', 'The ideas, in the author’s words, and where each stands'],
  ['DECISIONS.md', 'Decisions', 'What was settled, and why'],
  ['BUILD_STEPS.md', 'Build steps', 'The plan, step by step'],
  ['LEADS.md', 'Leads', 'Everything about the lead sound'],
  ['DESIGN_PLAN.md', 'Design plan', 'The first plan'],
];
/** Where the source is kept (the author, 2 Dec). */
export const REPO = 'https://github.com/dobneyresearch/kumobeat';

const STYLE = `
:root { --bg: #f4f2ee; --surface: #fff; --ink: #1d1f24; --muted: #6b6f78; --line: #d9d6cf; --accent: #3b5bdb; color-scheme: light dark; }
@media (prefers-color-scheme: dark) { :root { --bg: #14161b; --surface: #1d2027; --ink: #eceef2; --muted: #9298a4; --line: #2e323b; --accent: #7b93ff; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; }
main { max-width: 52rem; margin: 0 auto; padding: 2rem 1rem 4rem; }
a { color: var(--accent); }
nav { font-size: 0.9rem; color: var(--muted); margin-bottom: 1.5rem; }
h1, h2, h3, h4 { line-height: 1.25; }
code { font: 0.9em ui-monospace, "SFMono-Regular", Menlo, monospace; background: var(--surface); border: 1px solid var(--line); border-radius: 4px; padding: 0 0.25em; }
pre { background: var(--surface); border: 1px solid var(--line); border-radius: 8px; padding: 0.8rem 1rem; overflow-x: auto; }
pre code { border: 0; padding: 0; background: none; }
blockquote { margin: 1rem 0; padding: 0.2rem 1rem; border-left: 3px solid var(--accent); background: var(--surface); }
.table { overflow-x: auto; }
table { border-collapse: collapse; font-size: 0.92rem; margin: 1rem 0; }
th, td { border: 1px solid var(--line); padding: 0.35rem 0.6rem; text-align: left; vertical-align: top; }
th { background: var(--surface); }
.docs { list-style: none; padding: 0; }
.docs li { padding: 0.6rem 0; border-bottom: 1px solid var(--line); }
.docs span { display: block; color: var(--muted); font-size: 0.92rem; }
.credit { color: var(--muted); font-size: 0.9rem; margin-top: 3rem; border-top: 1px solid var(--line); padding-top: 1rem; }
.licence { white-space: pre-wrap; font: 0.85rem/1.5 ui-monospace, Menlo, monospace; }
`;

const CREDIT = 'Kumobeat © 2026 Dobney Research (dobneyresearch.com/kumobeat), free software under the GNU AGPL 3.0 or later, with a required credit: <a href="NOTICE.html">licence and credit</a>.';

const page = (title: string, body: string, up = true): string => `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Kumobeat</title>
<link rel="icon" type="image/svg+xml" href="../brand/kumobeat-mark.svg">
<style>${STYLE}</style>
</head>
<body>
<main>
<nav><a href="../">Kumobeat</a>${up ? ' · <a href="./">Open source</a>' : ''}</nav>
${body}
<p class="credit">${CREDIT}</p>
</main>
</body>
</html>
`;

/** Links between the documents go to their pages; to the credits, to the app's; anything else (into the source) is left as text. */
function link(href: string): string {
  if (/^(https?:|mailto:|#)/.test(href)) return href;
  const [path, hash] = href.split('#');
  if (DOCS.some(([f]) => f === path)) return `${path!.replace(/\.md$/, '.html')}${hash ? `#${hash}` : ''}`;
  if (path === 'LICENSE') return 'LICENSE.html';
  if (path === 'public/credits.html') return '../credits.html';
  return '';
}

export function publishOpen(root: string, out: string): string[] {
  const dir = join(out, 'open');
  mkdirSync(dir, { recursive: true });
  const made: string[] = [];
  for (const [file, title] of DOCS) {
    writeFileSync(join(dir, file.replace(/\.md$/, '.html')), page(title, markdown(readFileSync(join(root, file), 'utf8'), link)));
    made.push(file);
  }
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  writeFileSync(join(dir, 'LICENSE.html'), page('GNU Affero General Public License', `<h1>GNU Affero General Public License</h1>\n<p>Kumobeat’s licence, with the two additional terms in <a href="NOTICE.html">the notice</a>.</p>\n<div class="licence">${esc(readFileSync(join(root, 'LICENSE'), 'utf8'))}</div>`));
  // The source: on GitHub, at the commit built (so what is heard and what is read are the same).
  const full = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root }).toString().trim();
  const commit = full.slice(0, 7);
  const dirty = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: root }).toString().trim();
  const index = `<h1>Kumobeat is open: play it, change it, pass it on</h1>
<p>Kumobeat composes music as it plays, in forty-four styles, and lets you steer it. Every note is composed by its code, from rules about
rhythm, harmony, phrasing and how songs tell a story; no model writes the music and no songs are sampled. It was made by somebody who
isn’t particularly musical, listening and saying what they heard, with Claude writing the code.</p>
<p><strong>What would you make of it, directing your own Claude?</strong> The whole of it is open: the code, the notes Claude reads first,
and the log of why things are as they are.</p>
<h2>Take it on your own journey</h2>
<ol>
<li>Get the source from GitHub: <a href="${REPO}">${REPO.replace('https://', '')}</a> (the version you are hearing is
<a href="${REPO}/tree/${full}"><code>${commit}</code></a>). Clone it, or download it as a zip from there.</li>
<li>Install <a href="https://nodejs.org">Node</a>, then in the folder: <code>npm install</code> and <code>npm run dev</code>; open
<code>http://localhost:5180/</code> in Firefox and press Play.</li>
<li>Open the folder in <a href="https://claude.com/claude-code">Claude Code</a>. It reads <a href="CLAUDE.md">CLAUDE.md</a> first. Try:
<em>“Read STATUS.md and DIRECTIONS.md and tell me where this is and what’s weakest musically.”</em></li>
</ol>
<p>Claude can’t hear. It can measure, and it can be told: say what you hear in your own words, have it measured, make one change, listen to
the old and the new without knowing which is which, and write down what you decided. The <a href="README.html">read me</a> has good first
journeys.</p>
<h2>The licence, in short</h2>
<p>Free software under the <a href="LICENSE.html">GNU Affero General Public License</a>, version 3 or later, with two additional terms:
<strong>keep the credit</strong> (“Based on Kumobeat by Dobney Research”) and <strong>mark your version as changed</strong>. Share a
changed version, or run one where others can use it, and offer its source under the same licence, so others can experiment in turn. The
music you make is yours; the recorded sounds have <a href="../credits.html">their own licences</a>. <a href="NOTICE.html">The terms in
plain words</a>.</p>
<h2>The documents</h2>
<ul class="docs">
${DOCS.map(([f, title, what]) => `<li><a href="${f.replace(/\.md$/, '.html')}">${title}</a> <code>${f}</code><span>${what}</span></li>`).join('\n')}
<li><a href="LICENSE.html">GNU Affero General Public License</a> <code>LICENSE</code><span>The licence in full</span></li>
</ul>`;
  writeFileSync(join(dir, 'index.html'), page('Open source', index, false));
  return dirty ? [`the source linked is the last commit (${commit}); there are uncommitted changes not in it`] : [];
}

/** At the end of `npm run build`. */
export function openPlugin(): Plugin {
  let out = 'dist';
  let root = '.';
  return {
    name: 'kumobeat-open',
    apply: 'build',
    configResolved(c) {
      out = join(c.root, c.build.outDir);
      root = c.root;
    },
    closeBundle() {
      for (const w of publishOpen(root, out)) this.warn(w);
    },
  };
}
