import { describe, expect, it } from 'vitest';
import { markdown } from '../../tools/md.ts';

describe('the documents as pages (the open build, 2 Dec)', () => {
  it('headings, paragraphs joined, lists, tables, code, quotes and links', () => {
    const html = markdown('# Title\n\nOne line\nand the next.\n\n- **a** `x<y`\n  carried on\n- [b](STATUS.md#top)\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n```\nnpm i\n```\n\n> quoted', (h) => (h.startsWith('STATUS') ? 'STATUS.html#top' : ''));
    expect(html).toContain('<h1 id="title">Title</h1>');
    expect(html).toContain('<p>One line and the next.</p>');
    expect(html).toContain('<li><strong>a</strong> <code>x&lt;y</code> carried on</li>');
    expect(html).toContain('<a href="STATUS.html#top">b</a>');
    expect(html).toContain('<th>A</th>');
    expect(html).toContain('<td>2</td>');
    expect(html).toContain('<pre><code>npm i</code></pre>');
    expect(html).toContain('<blockquote><p>quoted</p></blockquote>');
  });

  it('a link into the source is left as its text', () => {
    expect(markdown('[the code](src/main.ts)', () => '')).toBe('<p>the code</p>');
  });
});
