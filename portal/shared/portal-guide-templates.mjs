/**
 * Portable guide section builders.
 *
 * These turn installation data (a list of businesses, a list of quick wins)
 * into guide sections that satisfy the existing block model in
 * shared/portal-guide-blocks.mjs. Nothing here contains customer wording:
 * an installation supplies its own records, so the framework stays portable
 * and no installation's content ships in the product.
 *
 * Only the three approved name placeholders ({{portalName}},
 * {{assistantName}}, {{businessName}}) may appear in text. Business names,
 * labels and notes are data and are never treated as instructions.
 */
import {GUIDE_LIMITS, validateGuideBlock, validateGuideText} from './portal-guide-blocks.mjs';

const fail = code => {
  throw Object.assign(Error(code), {code});
};

const TEXT_MAX = 2000;
const TITLE_MAX = 160;
const SECTION_ID = /^[-A-Za-z0-9_]{1,60}$/;

const clean = (value, code, max = TEXT_MAX) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max) fail(code);
  validateGuideText(value, max, {required: true});
  return value;
};

const sectionShell = (id, title, kind) => {
  if (typeof id !== 'string' || !SECTION_ID.test(id)) fail('invalid_section_id');
  return {id, title: clean(title, 'invalid_section_title', TITLE_MAX), kind, body: [], blocks: []};
};

const assertBlocks = blocks => {
  if (blocks.length > GUIDE_LIMITS.blocksPerSection) fail('too_many_blocks');
  blocks.forEach(validateGuideBlock);
  return blocks;
};

/**
 * A per-business map: one table row per business, plus an honesty callout.
 *
 * @param {object} input
 * @param {Array<{name:string,purpose?:string,asked:string,working:string,open:string}>} input.businesses
 * @param {string} [input.id]
 * @param {string} [input.title]
 * @param {string} [input.intro]
 * @param {string} [input.caption]
 * @param {{title:string,text:string}} [input.provenance]
 * @param {string[]} [input.headers]
 */
export function businessMapSection(input) {
  if (!input || typeof input !== 'object') fail('input_required');
  const businesses = input.businesses;
  if (!Array.isArray(businesses) || businesses.length < 1 || businesses.length > 8) fail('invalid_business_count');

  const headers = input.headers ?? ['Business', 'What it asked for', 'What works today', 'Still open'];
  if (!Array.isArray(headers) || headers.length !== 4) fail('invalid_business_headers');
  headers.forEach(h => clean(h, 'invalid_business_header', 240));

  const rows = businesses.map((b, i) => {
    if (!b || typeof b !== 'object') fail('invalid_business_row');
    const name = clean(b.name, `invalid_business_name_${i}`, 240);
    const label = b.purpose ? `${name} — ${clean(b.purpose, `invalid_business_purpose_${i}`, 240)}` : name;
    return [label, clean(b.asked, `invalid_business_asked_${i}`), clean(b.working, `invalid_business_working_${i}`), clean(b.open, `invalid_business_open_${i}`)];
  });

  const section = sectionShell(input.id ?? 'business-map', input.title ?? 'Every business, what it asked for, what works', 'paragraphs');
  const intro = input.intro ?? 'Each business, what it asked for, and what actually works today.';
  section.body.push(clean(intro, 'invalid_business_intro'));

  if (input.provenance) {
    const {title, text} = input.provenance;
    section.blocks.push({id: 'business-map-provenance', type: 'callout', title: clean(title, 'invalid_provenance_title', 240), text: clean(text, 'invalid_provenance_text')});
  }
  section.blocks.push({id: 'business-map-table', type: 'table', headers, rows, ...(input.caption ? {caption: clean(input.caption, 'invalid_business_caption', 240)} : {})});

  return {...section, blocks: assertBlocks(section.blocks)};
}

/**
 * Numbered quick wins: short, actionable, explicitly labelled as suggestions.
 *
 * @param {object} input
 * @param {Array<string|{text:string}>} input.wins
 * @param {string} [input.id]
 * @param {string} [input.title]
 * @param {string} [input.intro]
 * @param {{title:string,text:string}} [input.note]
 */
export function quickWinsSection(input) {
  if (!input || typeof input !== 'object') fail('input_required');
  const wins = input.wins;
  if (!Array.isArray(wins) || wins.length < 1 || wins.length > 8) fail('invalid_win_count');
  const items = wins.map((w, i) => clean(typeof w === 'string' ? w : w && w.text, `invalid_win_${i}`));

  const section = sectionShell(input.id ?? 'quick-wins', input.title ?? 'Five things worth doing this month', 'steps');
  section.body.push(clean(input.intro ?? 'Practical changes, in the order that gives the most benefit for the least effort. None of these is a promise or an existing commitment.', 'invalid_quick_wins_intro'));
  section.blocks.push({id: 'quick-wins-list', type: 'ordered-list', items});
  if (input.note) {
    const {title, text} = input.note;
    section.blocks.push({id: 'quick-wins-note', type: 'callout', title: clean(title, 'invalid_note_title', 240), text: clean(text, 'invalid_note_text')});
  }
  return {...section, blocks: assertBlocks(section.blocks)};
}

/** Section ids this module knows how to build, for setup tooling and tests. */
export const PORTABLE_GUIDE_SECTIONS = Object.freeze(['business-map', 'quick-wins']);
