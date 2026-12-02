// A small Markdown renderer for the project's own documents, at build time only (the documents published with the build, 2 Dec): headings,
// paragraphs, lists, tables, code, quotes, rules, links, bold and italics. Enough for STATUS, CLAUDE.md and the rest; not a general one.

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Inline: `code`, **bold**, *italic*, [text](link) (links rewritten by `link`). */
function inline(s: string, link: (href: string) => string): string {
  const codes: string[] = [];
  let t = s.replace(/`([^`]+)`/g, (_, c: string) => `\u0000${codes.push(esc(c)) - 1}\u0000`);
  t = esc(t);
  // (A link the published pages can't follow, into the source, is left as its text.)
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text: string, href: string) => {
    const to = link(href.replace(/&amp;/g, '&'));
    return to ? `<a href="${to.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">${text}</a>` : text;
  });
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, '$1<em>$2</em>');
  return t.replace(/\u0000(\d+)\u0000/g, (_, i: string) => `<code>${codes[Number(i)]}</code>`);
}

export function markdown(text: string, link: (href: string) => string = (h) => h): string {
  const lines = text.replace(/\r/g, '').split('\n');
  const out: string[] = [];
  let i = 0;
  const para: string[] = [];
  const flush = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '), link)}</p>`);
    para.length = 0;
  };
  while (i < lines.length) {
    const line = lines[i]!;
    if (/^```/.test(line)) {
      flush();
      const code: string[] = [];
      for (i++; i < lines.length && !/^```/.test(lines[i]!); i++) code.push(lines[i]!);
      out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
      i++;
      continue;
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      flush();
      const id = h[2]!.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      out.push(`<h${h[1]!.length} id="${id}">${inline(h[2]!, link)}</h${h[1]!.length}>`);
      i++;
      continue;
    }
    if (/^---+\s*$/.test(line)) {
      flush();
      out.push('<hr>');
      i++;
      continue;
    }
    if (/^\|/.test(line)) {
      flush();
      const rows: string[][] = [];
      for (; i < lines.length && /^\|/.test(lines[i]!); i++) {
        const cells = lines[i]!.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
        if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
        rows.push(cells);
      }
      const [head, ...body] = rows;
      out.push(`<div class="table"><table><thead><tr>${head!.map((c) => `<th>${inline(c, link)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c, link)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^>\s?/.test(line)) {
      flush();
      const q: string[] = [];
      for (; i < lines.length && /^>\s?/.test(lines[i]!); i++) q.push(lines[i]!.replace(/^>\s?/, ''));
      out.push(`<blockquote>${markdown(q.join('\n'), link)}</blockquote>`);
      continue;
    }
    const item = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(line);
    if (item) {
      flush();
      const ordered = /\d/.test(item[2]!);
      const items: string[] = [];
      while (i < lines.length) {
        const m = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(lines[i]!);
        if (!m) break;
        const parts = [m[3]!];
        // (An item's continuation lines are indented; a nested item is joined into its parent's text.)
        for (i++; i < lines.length && /^\s+\S/.test(lines[i]!) && !/^\s*([-*]|\d+\.)\s/.test(lines[i]!); i++) parts.push(lines[i]!.trim());
        items.push(`<li>${inline(parts.join(' '), link)}</li>`);
        while (i < lines.length && /^\s{2,}([-*]|\d+\.)\s/.test(lines[i]!)) {
          const n = /^\s+([-*]|\d+\.)\s+(.*)$/.exec(lines[i]!)!;
          const sub = [n[2]!];
          for (i++; i < lines.length && /^\s{4,}\S/.test(lines[i]!) && !/^\s*([-*]|\d+\.)\s/.test(lines[i]!); i++) sub.push(lines[i]!.trim());
          items[items.length - 1] = items[items.length - 1]!.replace(/<\/li>$/, `<ul><li>${inline(sub.join(' '), link)}</li></ul></li>`);
        }
      }
      out.push(`<${ordered ? 'ol' : 'ul'}>${items.join('')}</${ordered ? 'ol' : 'ul'}>`);
      continue;
    }
    if (!line.trim()) {
      flush();
      i++;
      continue;
    }
    para.push(line.trim());
    i++;
  }
  flush();
  return out.join('\n').replace(/<\/ul><ul>/g, '');
}
