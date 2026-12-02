/**
 * Document library presentation contract.
 *
 * The library can be browsed as a detail-first list (no previews required) or
 * as a visual grid. Both views render the same approved metadata, so neither
 * view can widen what a reader is allowed to see.
 *
 * @typedef {'list' | 'grid'} DocumentViewMode
 * @typedef {import('./knowledgeTypes').KnowledgeDocument} KnowledgeDocument
 */

export const DOCUMENT_VIEW_STORAGE_KEY = 'simplylucy.knowledge.view';

/** @param {unknown} value @returns {DocumentViewMode} */
export function normalizeDocumentViewMode(value) {
  return value === 'grid' ? 'grid' : 'list';
}

/** @param {{ getItem(key: string): string | null } | undefined | null} storage @returns {DocumentViewMode} */
export function readDocumentViewMode(storage) {
  if (!storage) return 'list';
  try {
    return normalizeDocumentViewMode(storage.getItem(DOCUMENT_VIEW_STORAGE_KEY));
  } catch {
    return 'list';
  }
}

/** @param {{ setItem(key: string, value: string): void } | undefined | null} storage @param {DocumentViewMode} mode */
export function writeDocumentViewMode(storage, mode) {
  if (!storage) return;
  try {
    storage.setItem(DOCUMENT_VIEW_STORAGE_KEY, normalizeDocumentViewMode(mode));
  } catch {
    /* Storage can be unavailable in private or quota-limited contexts. */
  }
}

/** @type {Record<string, string>} */
export const statusLabels = {
  canonical: 'Canonical',
  active: 'Active',
  provisional: 'Provisional review',
  reference: 'Reference',
  superseded: 'Superseded'
};

/** Approximate source size, labelled as approximate so it is never read as an exact byte count. @param {string} markdown */
export function formatDocumentSize(markdown) {
  const bytes = new TextEncoder().encode(markdown ?? '').length;
  if (bytes < 1024) return `${bytes} B`;
  const kilobytes = bytes / 1024;
  if (kilobytes < 100) return `~${kilobytes.toFixed(1)} KB`;
  return `~${Math.round(kilobytes)} KB`;
}

/** @param {string | undefined} value */
export function formatDocumentDate(value) {
  if (!value) return 'No review date recorded';
  const parsed = new Date(`${value.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return 'Review date unavailable';
  return parsed.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

const SAFE_CATEGORY = /^[a-z0-9_-]+$/i;
const SAFE_ISSUE = /^[A-Za-z0-9._-]{1,32}$/;

/**
 * Reader-safe list/grid metadata. Provider paths and raw source revisions are
 * deliberately excluded; only approved reader-facing fields are returned.
 * @param {KnowledgeDocument} document
 */
export function toDocumentListItem(document) {
  const category = SAFE_CATEGORY.test(document.category) ? document.category : 'uncategorised';
  return {
    slug: document.slug,
    title: document.title,
    category,
    type: 'Markdown document',
    size: formatDocumentSize(document.markdown),
    date: formatDocumentDate(document.reviewedAt),
    status: document.status,
    statusLabel: statusLabels[document.status] ?? document.status,
    related: (document.relatedIssueIds ?? []).filter((id) => SAFE_ISSUE.test(id)).slice(0, 3),
    previewKind: 'markdown',
    previewLabel: 'Preview unavailable · Markdown source',
    previewAvailable: false
  };
}

/** Truthful fallback badge for documents whose preview cannot be rendered safely. @param {{ previewKind: string }} item */
export function previewBadge(item) {
  switch (item.previewKind) {
    case 'markdown':
      return 'MD';
    default:
      return 'DOC';
  }
}
