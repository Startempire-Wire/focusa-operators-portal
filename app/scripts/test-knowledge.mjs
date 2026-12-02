import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const source = readFileSync('src/lib/strategy/markdown.ts', 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { parseInline, parseMarkdown } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
const links = { 'docs/approved.md': 'approved' };
for (const target of ['javascript:alert(1)', 'data:text/html,evil', 'vbscript:evil', 'file:///secret', '../../secret.md', '//evil.test']) {
  assert.equal(parseInline(`[test](${target})`, 'docs/source.md', links).some(t => t.type === 'link'), false, target);
}
assert.equal(parseInline('[approved](approved.md)', 'docs/source.md', links)[0].href, '/strategy?doc=approved');
assert.equal(parseInline('[safe](https://example.com)', 'docs/source.md', links)[0].external, true);
const raw = '<script>alert(1)</script><img src=x onerror=alert(1)>';
assert.deepEqual(parseInline(raw, 'docs/source.md', links), [{ type: 'text', text: raw }]);
const blocks = parseMarkdown('# Title\n\n## Same\n\n## Same\n\n```html\n<script>evil</script>\n```', 'docs/source.md', links);
assert.deepEqual(blocks.filter(b => b.type === 'heading').map(b => b.anchor), ['title', 'same', 'same-1']);
assert.equal(blocks.at(-1).type, 'code');
const list = parseMarkdown('- Parent\n  - Child\n- Second', 'docs/source.md', links)[0];
assert.equal(list.type, 'list');
assert.equal(list.items[0].children[0].items[0].tokens[0].text, 'Child');
const table = parseMarkdown('| Key | Value |\n| --- | --- |\n| Literal | a\\|b |', 'docs/source.md', links)[0];
assert.equal(table.type, 'table');
assert.equal(table.rows[0][1][0].text, 'a|b');
const pathTable = parseMarkdown(String.raw`| Path | Value |
| --- | --- |
| Windows | C:\Users\Example\docs |
| Escaped slash | a\\b |`, 'docs/source.md', links)[0];
assert.equal(pathTable.rows[0][1][0].text, String.raw`C:\Users\Example\docs`);
assert.equal(pathTable.rows[1][1][0].text, String.raw`a\b`);
assert.ok(!readFileSync('src/lib/strategy/components/MarkdownDocument.svelte', 'utf8').includes('{@html'));
console.log('Knowledge renderer fixtures passed: unsafe protocols, unlisted paths, escaped HTML, safe links, duplicate anchors, nested lists, escaped table pipes, code fences.');
