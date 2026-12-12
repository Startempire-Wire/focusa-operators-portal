import type { InlineToken, MarkdownBlock, MarkdownListItem } from './knowledgeTypes';

export type KnowledgeLinkMap = Record<string, string>;

function plainHeading(value: string): string {
  return value
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .trim();
}

function slugBase(value: string): string {
  return plainHeading(value)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-') || 'section';
}

function normalizeDocumentTarget(sourcePath: string, target: string): string | undefined {
  const cleanTarget = target.split(/[?#]/, 1)[0].replace(/^\.\//, '');
  if (!cleanTarget) return undefined;
  if (cleanTarget.startsWith('docs/')) return cleanTarget;
  if (cleanTarget.startsWith('/')) return undefined;
  const sourceParts = sourcePath.split('/');
  sourceParts.pop();
  for (const part of cleanTarget.split('/')) {
    if (part === '..') sourceParts.pop();
    else if (part !== '.') sourceParts.push(part);
  }
  return sourceParts.join('/');
}

function safeHref(rawHref: string, sourcePath: string, documentLinks: KnowledgeLinkMap): { href: string; external: boolean } | undefined {
  const href = rawHref.trim();
  if (/^https?:\/\//i.test(href)) return { href, external: true };
  if (/^mailto:/i.test(href)) return { href, external: true };
  if (href.startsWith('#') && /^#[a-z0-9_-]+$/i.test(href)) return { href, external: false };
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return undefined;

  const sourceTarget = normalizeDocumentTarget(sourcePath, href);
  const slug = sourceTarget ? documentLinks[sourceTarget] : undefined;
  if (!slug) return undefined;
  const fragment = href.includes('#') ? `#${href.split('#', 2)[1].replace(/[^a-z0-9_-]/gi, '')}` : '';
  return { href: `/strategy?doc=${encodeURIComponent(slug)}${fragment}`, external: false };
}

export function parseInline(value: string, sourcePath: string, documentLinks: KnowledgeLinkMap): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let cursor = 0;

  for (const match of value.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > cursor) tokens.push({ type: 'text', text: value.slice(cursor, index) });
    const segment = match[0];
    if (segment.startsWith('`')) {
      tokens.push({ type: 'code', text: segment.slice(1, -1) });
    } else if (segment.startsWith('**')) {
      tokens.push({ type: 'strong', text: segment.slice(2, -2) });
    } else if (segment.startsWith('*')) {
      tokens.push({ type: 'emphasis', text: segment.slice(1, -1) });
    } else {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(segment);
      const safe = link ? safeHref(link[2], sourcePath, documentLinks) : undefined;
      tokens.push(safe && link
        ? { type: 'link', text: link[1], href: safe.href, external: safe.external }
        : { type: 'text', text: link?.[1] ?? segment });
    }
    cursor = index + segment.length;
  }

  if (cursor < value.length) tokens.push({ type: 'text', text: value.slice(cursor) });
  return tokens.length ? tokens : [{ type: 'text', text: '' }];
}

function tableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  const cells: string[] = [];
  let cell = '';
  let escaped = false;

  for (const character of trimmed) {
    if (escaped) {
      cell += character === '|' || character === '\\' ? character : `\\${character}`;
      escaped = false;
    } else if (character === '\\') {
      escaped = true;
    } else if (character === '|') {
      cells.push(cell.trim());
      cell = '';
    } else {
      cell += character;
    }
  }
  if (escaped) cell += '\\';
  cells.push(cell.trim());
  return cells;
}

function isTableDivider(line: string): boolean {
  const cells = tableCells(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function listMatch(line: string): { indent: number; ordered: boolean; content: string } | undefined {
  const match = /^(\s*)(?:(\d+)[.)]|[-+*])\s+(.+)$/.exec(line);
  if (!match) return undefined;
  return { indent: match[1].replace(/\t/g, '    ').length, ordered: Boolean(match[2]), content: match[3] };
}

function parseList(lines: string[], start: number, baseIndent: number, ordered: boolean, sourcePath: string, documentLinks: KnowledgeLinkMap): { block: Extract<MarkdownBlock, { type: 'list' }>; nextIndex: number } {
  const items: MarkdownListItem[] = [];
  let index = start;

  while (index < lines.length) {
    const current = listMatch(lines[index]);
    if (!current || current.indent < baseIndent) break;
    if (current.indent > baseIndent) {
      const parent = items.at(-1);
      if (!parent) break;
      const child = parseList(lines, index, current.indent, current.ordered, sourcePath, documentLinks);
      parent.children = [...(parent.children ?? []), { ordered: child.block.ordered, items: child.block.items }];
      index = child.nextIndex;
      continue;
    }
    if (current.ordered !== ordered) break;

    const item: MarkdownListItem = { tokens: parseInline(current.content, sourcePath, documentLinks) };
    items.push(item);
    index += 1;

    while (index < lines.length) {
      const next = listMatch(lines[index]);
      if (!next) break;
      if (next.indent <= baseIndent) break;
      const child = parseList(lines, index, next.indent, next.ordered, sourcePath, documentLinks);
      item.children = [...(item.children ?? []), { ordered: child.block.ordered, items: child.block.items }];
      index = child.nextIndex;
    }
  }

  return { block: { type: 'list', ordered, items }, nextIndex: index };
}

export function parseMarkdown(markdown: string, sourcePath: string, documentLinks: KnowledgeLinkMap): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  const seenAnchors = new Map<string, number>();
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = /^\s*```([^`]*)$/.exec(line);
    if (fence) {
      const body: string[] = [];
      index += 1;
      while (index < lines.length && !/^\s*```/.test(lines[index])) body.push(lines[index++]);
      if (index < lines.length) index += 1;
      blocks.push({ type: 'code', language: fence[1].trim() || undefined, text: body.join('\n') });
      continue;
    }

    const heading = /^(#{1,4})\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) {
      const text = plainHeading(heading[2]);
      const base = slugBase(text);
      const count = seenAnchors.get(base) ?? 0;
      seenAnchors.set(base, count + 1);
      blocks.push({
        type: 'heading',
        depth: heading[1].length,
        anchor: count ? `${base}-${count}` : base,
        tokens: parseInline(heading[2], sourcePath, documentLinks)
      });
      index += 1;
      continue;
    }

    if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      blocks.push({ type: 'rule' });
      index += 1;
      continue;
    }

    if (line.includes('|') && index + 1 < lines.length && isTableDivider(lines[index + 1])) {
      const headers = tableCells(line).map((cell) => parseInline(cell, sourcePath, documentLinks));
      const rows: InlineToken[][][] = [];
      index += 2;
      while (index < lines.length && lines[index].includes('|') && lines[index].trim()) {
        rows.push(tableCells(lines[index]).map((cell) => parseInline(cell, sourcePath, documentLinks)));
        index += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    const list = listMatch(line);
    if (list) {
      const parsed = parseList(lines, index, list.indent, list.ordered, sourcePath, documentLinks);
      blocks.push(parsed.block);
      index = parsed.nextIndex;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quote: string[] = [];
      while (index < lines.length && /^>\s?/.test(lines[index])) quote.push(lines[index++].replace(/^>\s?/, ''));
      blocks.push({ type: 'quote', tokens: parseInline(quote.join(' '), sourcePath, documentLinks) });
      continue;
    }

    const paragraph = [line.trim()];
    index += 1;
    while (index < lines.length && lines[index].trim()) {
      const next = lines[index];
      if (/^(#{1,4})\s+/.test(next) || /^\s*```/.test(next) || /^\s*(?:(\d+)[.)]|[-+*])\s+/.test(next) || /^>\s?/.test(next)) break;
      if (next.includes('|') && index + 1 < lines.length && isTableDivider(lines[index + 1])) break;
      paragraph.push(next.trim());
      index += 1;
    }
    blocks.push({ type: 'paragraph', tokens: parseInline(paragraph.join(' '), sourcePath, documentLinks) });
  }

  return blocks;
}
