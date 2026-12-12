import test from 'node:test';
import assert from 'node:assert/strict';
import {businessMapSection, quickWinsSection, PORTABLE_GUIDE_SECTIONS} from './portal-guide-templates.mjs';
import {validateGuideBlock, validateGuideText} from './portal-guide-blocks.mjs';
import {validatePortalGuide, renderPortalGuide} from './portal-guide.mjs';

const businesses = [
  {name: 'Alpha Services', purpose: 'Bookkeeping', asked: 'Monthly close.', working: 'Checks arrive each weekday.', open: 'Period sign-off.'},
  {name: 'Beta Studio', asked: 'Intake forms.', working: 'Public site is live.', open: 'Form delivery proof.'}
];
const wins = ['Fix the unwatched mailbox.', 'Agree payment dates.', 'Validate the business list.'];

const temporalGuide = (sections) => ({mode: 'configured', title: '{{portalName}} guide', intro: 'Work with {{assistantName}}.', sections});

test('business map builds a valid four-column section from installation data', () => {
  const section = businessMapSection({businesses, provenance: {title: 'Where this came from', text: 'Rebuilt from saved records.'}, caption: 'Your businesses'});
  assert.equal(section.id, 'business-map');
  assert.equal(section.kind, 'paragraphs');
  assert.equal(section.blocks.length, 2);
  section.blocks.forEach(b => assert.deepEqual(validateGuideBlock(b), b));
  const table = section.blocks[1];
  assert.equal(table.type, 'table');
  assert.deepEqual(table.headers, ['Business', 'What it asked for', 'What works today', 'Still open']);
  assert.equal(table.rows.length, 2);
  assert.equal(table.rows[0][0], 'Alpha Services — Bookkeeping');
  assert.equal(table.rows[1][0], 'Beta Studio');
});

test('quick wins builds an ordered list and optional closing note', () => {
  const section = quickWinsSection({wins, note: {title: 'Start here', text: 'Ask {{assistantName}} today.'}});
  assert.equal(section.id, 'quick-wins');
  assert.equal(section.kind, 'steps');
  assert.deepEqual(section.blocks[0], {id: 'quick-wins-list', type: 'ordered-list', items: wins});
  section.blocks.forEach(b => assert.deepEqual(validateGuideBlock(b), b));
  assert.equal(quickWinsSection({wins}).blocks.length, 1);
});

test('placeholders stay limited to the three approved names and never become instructions', () => {
  const section = businessMapSection({businesses: [{name: '{{portalName}} Holdings', asked: 'Ask {{businessName}}.', working: 'Works for {{assistantName}}.', open: 'None.'}]});
  const table = section.blocks[0];
  table.rows.flat().forEach(cell => assert.equal(validateGuideText(cell), cell));
  assert.throws(() => businessMapSection({businesses: [{name: 'X', asked: 'Use {{ownerName}}.', working: 'y', open: 'z'}]}));
  assert.throws(() => businessMapSection({businesses: [{name: 'X', asked: '<b>bold</b>', working: 'y', open: 'z'}]}));
});

test('inputs are bounded: no empty data, no unbounded rows or wins', () => {
  assert.throws(() => businessMapSection({businesses: []}), e => e.code === 'invalid_business_count');
  assert.throws(() => businessMapSection({businesses: Array.from({length: 9}, () => businesses[0])}), e => e.code === 'invalid_business_count');
  assert.throws(() => quickWinsSection({wins: []}), e => e.code === 'invalid_win_count');
  assert.throws(() => quickWinsSection({wins: Array.from({length: 9}, () => 'x')}), e => e.code === 'invalid_win_count');
  assert.throws(() => businessMapSection({businesses: [{name: '', asked: 'a', working: 'b', open: 'c'}]}), e => e.code === 'invalid_business_name_0');
  assert.throws(() => businessMapSection({businesses, headers: ['Only one']}), e => e.code === 'invalid_business_headers');
});

test('generated sections validate inside a whole guide and render across different installations', () => {
  const sections = [
    {id: 'start', title: 'Start here', kind: 'paragraphs', body: ['Read the report.']},
    businessMapSection({businesses}),
    quickWinsSection({wins})
  ];
  const guide = temporalGuide(sections);
  assert.deepEqual(validatePortalGuide(guide), guide);
  const first = renderPortalGuide(guide, {portalName: 'North Office', assistantName: 'Avery'});
  const second = renderPortalGuide(guide, {portalName: 'South Office', assistantName: 'Morgan'});
  assert.equal(first.title, 'North Office guide');
  assert.equal(second.title, 'South Office guide');
  assert.deepEqual(first.sections[1].blocks, second.sections[1].blocks);
  assert.deepEqual(PORTABLE_GUIDE_SECTIONS, ['business-map', 'quick-wins']);
});

test('no installation wording ships with the module', () => {
  const section = businessMapSection({businesses});
  const rendered = JSON.stringify(section);
  for (const forbidden of ['Lucy', 'Agil', 'Preem', 'Rest Ezzz', 'SimplyLucy']) assert.equal(rendered.includes(forbidden), false);
});
