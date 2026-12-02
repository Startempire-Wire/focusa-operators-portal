import assert from 'node:assert/strict';
import {
  DOCUMENT_VIEW_STORAGE_KEY,
  formatDocumentDate,
  formatDocumentSize,
  normalizeDocumentViewMode,
  previewBadge,
  readDocumentViewMode,
  toDocumentListItem,
  writeDocumentViewMode
} from './documentView.js';

assert.equal(normalizeDocumentViewMode('grid'), 'grid');
assert.equal(normalizeDocumentViewMode('list'), 'list');
assert.equal(normalizeDocumentViewMode(undefined), 'list', 'unknown values fail safe to the detail-first list');
assert.equal(normalizeDocumentViewMode('GRID'), 'list', 'view state is not case-fudged');

const store = new Map();
const storage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, value)
};
assert.equal(readDocumentViewMode(undefined), 'list', 'missing storage falls back to list');
assert.equal(readDocumentViewMode(storage), 'list');
writeDocumentViewMode(storage, 'grid');
assert.equal(store.get(DOCUMENT_VIEW_STORAGE_KEY), 'grid');
assert.equal(readDocumentViewMode(storage), 'grid');
const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
assert.equal(readDocumentViewMode(throwing), 'list');
writeDocumentViewMode(throwing, 'grid');

assert.equal(formatDocumentSize('abc'), '3 B');
assert.ok(formatDocumentSize('x'.repeat(2048)).startsWith('~2.0 KB'));
assert.ok(formatDocumentSize('x'.repeat(204800)).startsWith('~200 KB'));
assert.equal(formatDocumentDate(undefined), 'No review date recorded');
assert.equal(formatDocumentDate('not-a-date'), 'Review date unavailable');
assert.equal(formatDocumentDate('2026-11-04'), 'Nov 4, 2026');

const document = {
  slug: 'example',
  title: 'Example document',
  category: 'operations',
  status: 'canonical',
  owner: 'Internal Owner',
  reviewedAt: '2026-11-04',
  sourcePath: '/srv/private/provider/path/example.md',
  sourceRevision: 'rev-9f2',
  summary: 'Summary',
  relatedIssueIds: ['slcp-ybq.16.4', '../../etc/passwd', 'x'.repeat(40)],
  relatedDocumentSlugs: [],
  headings: [],
  markdown: '# Example\n\nBody text.'
};
const item = toDocumentListItem(document);
assert.equal(item.type, 'Markdown document');
assert.equal(item.statusLabel, 'Canonical');
assert.equal(item.date, 'Nov 4, 2026');
assert.equal(item.previewAvailable, false);
assert.equal(item.previewLabel, 'Preview unavailable · Markdown source');
assert.deepEqual(item.related, ['slcp-ybq.16.4'], 'unsafe related identifiers are dropped');
const serialized = JSON.stringify(item);
assert.ok(!serialized.includes('sourcePath') && !serialized.includes('/srv/private'), 'provider paths never reach the view model');
assert.ok(!serialized.includes('rev-9f2'), 'raw source revisions never reach the view model');
assert.equal(previewBadge(item), 'MD');
assert.equal(previewBadge({ previewKind: 'pdf' }), 'DOC', 'unknown preview kinds use the generic fallback');

const unsafeCategory = toDocumentListItem({ ...document, category: '../../secret' });
assert.equal(unsafeCategory.category, 'uncategorised');

console.log('documentView: list/grid, metadata, fallback and privacy checks passed');
