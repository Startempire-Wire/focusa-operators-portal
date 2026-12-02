import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
const repositoryRoot = realpathSync(resolve(appRoot, '..'));
const docsRoot = realpathSync(resolve(repositoryRoot, 'docs'));
const outputPath = resolve(appRoot, 'src/lib/strategy/knowledgeCatalog.generated.ts');

const entries = [
  ['chief-of-staff', 'docs/chief-of-staff-operating-strategy.md', 'strategy', 'canonical', 'Chief of Staff', 'The governing strategy for priorities, assignments, decisions, cadence, verification, and learning.'],
  ['pwa-roadmap', 'docs/simplylucy-pwa-openclaw-roadmap.md', 'strategy', 'active', 'Product lead', 'The sequenced roadmap for the private SimplyLucy PWA and its OpenClaw integration.'],
  ['multi-agent-plan', 'docs/multi-agent-implementation-plan.md', 'strategy', 'active', 'Lead agent', 'Coordination rules, work lanes, dependencies, ownership, and integration practices for parallel agents.'],
  ['business-portfolio', 'docs/business-portfolio.md', 'portfolio', 'provisional', 'Chief of Staff', 'Evidence-grounded portfolio map with ownership and operating-status confidence boundaries.'],
  ['ecommerce-activity', 'docs/ecommerce-activity.md', 'portfolio', 'provisional', 'Chief of Staff', 'Sanitized assessment of historical ecommerce operations, obligations, and unresolved ownership.'],
  ['social-platform-audit', 'docs/social-media-platform-audit.md', 'portfolio', 'provisional', 'Chief of Staff', 'Read-only platform and account-presence assessment with access and governance gaps.'],
  ['social-operations', 'docs/social-media-operations.md', 'portfolio', 'active', 'Marketing operations', 'Publishing gates, channel priorities, routing rules, and schedule-readiness controls.'],
  ['relationship-map', 'docs/relationship-map.md', 'portfolio', 'provisional', 'Chief of Staff', 'Sanitized relationship architecture for routing work while preserving role uncertainty.'],
  ['open-loops', 'docs/open-loop-register.md', 'portfolio', 'active', 'Chief of Staff', 'Candidate decisions, blockers, obligations, and follow-ups requiring disposition.'],
  ['voice-profile', 'docs/lucy-voice-profile.md', 'communication', 'provisional', 'Lucy communications', 'Validated provisional writing profile for drafting in Lucy’s established voice.'],
  ['action-inbox-mvp', 'docs/simplylucy-action-inbox-mvp.md', 'product', 'active', 'Product lead', 'Approval-first Action Inbox scope, state model, guardrails, and rollout plan.'],
  ['voice-first-architecture', 'docs/voice-first-assistant-architecture.md', 'product', 'active', 'Product lead', 'Voice capture, transcript review, evidence, audit, and execution-boundary architecture.'],
  ['business-partner-interface', 'docs/openclaw-business-partner-interface.md', 'product', 'active', 'Product lead', 'OpenClaw adapter and transparent business-partner interaction model.'],
  ['customer-interaction', 'docs/global-customer-interaction.md', 'product', 'active', 'Product lead', 'Separation of public customer intake from Lucy’s protected private control plane.'],
  ['infrastructure', 'docs/infrastructure.md', 'operations', 'canonical', 'Infrastructure lead', 'Living source of truth for machines, services, trust boundaries, and immediate infrastructure work.'],
  ['bootstrap-status', 'docs/bootstrap-status.md', 'operations', 'active', 'Infrastructure lead', 'Current installed, operational, partial, and blocked bootstrap capabilities.'],
  ['google-workspace', 'docs/google-workspace.md', 'operations', 'reference', 'Workspace operations', 'Google Workspace identity, authorization, service coverage, and secret-handling record.'],
  ['assistant-auth', 'docs/assistant-auth-architecture.md', 'security', 'active', 'Security lead', 'Layered assistant authentication architecture and migration boundaries.'],
  ['assistant-deployment', 'docs/public-assistant-ui-deployment.md', 'operations', 'active', 'Deployment lead', 'Authenticated assistant deployment, verification, rollback, and remaining access work.'],
  ['vps-web-surfaces', 'docs/vps-web-surfaces.md', 'operations', 'reference', 'Infrastructure lead', 'VPS partitioning, web roots, nginx surfaces, and deployment constraints.'],
  ['software-inventory', 'docs/software-inventory.md', 'operations', 'reference', 'Infrastructure lead', 'Installed and latest stable software versions with tracked upgrade gaps.']
];

const allowlistedPaths = new Set(entries.map((entry) => entry[1]));

function assertSafeSourcePath(sourcePath) {
  if (!allowlistedPaths.has(sourcePath)) throw new Error(`Source is not allowlisted: ${sourcePath}`);
  if (!sourcePath.startsWith('docs/') || sourcePath.includes('..') || sourcePath.includes('\\')) {
    throw new Error(`Unsafe source path: ${sourcePath}`);
  }

  const candidate = resolve(repositoryRoot, sourcePath);
  const resolved = realpathSync(candidate);
  const withinDocs = resolved === docsRoot || resolved.startsWith(`${docsRoot}${sep}`);
  if (!withinDocs) throw new Error(`Source escaped docs root: ${sourcePath}`);
  if (!lstatSync(candidate).isFile()) throw new Error(`Source is not a regular file: ${sourcePath}`);
  return resolved;
}

function gitValue(args, fallback) {
  try {
    return execFileSync('git', args, { cwd: repositoryRoot, encoding: 'utf8' }).trim() || fallback;
  } catch {
    return fallback;
  }
}

function headingText(value) {
  return value
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .trim();
}

function slugBase(value) {
  return headingText(value)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-') || 'section';
}

function extractHeadings(markdown) {
  const seen = new Map();
  const headings = [];
  let inFence = false;

  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = /^(#{1,4})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) continue;
    const text = headingText(match[2]);
    const base = slugBase(text);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    headings.push({ depth: match[1].length, text, anchor: count ? `${base}-${count}` : base });
  }
  return headings;
}

function extractTitle(markdown, sourcePath) {
  const match = /^#\s+(.+)$/m.exec(markdown);
  if (!match) throw new Error(`Missing H1 title: ${sourcePath}`);
  return headingText(match[1]);
}

function extractReviewedAt(markdown, sourcePath) {
  const explicit = /(?:Last reviewed|Last verified):\s*\*{0,2}(\d{4}-\d{2}-\d{2})/i.exec(markdown)?.[1];
  return explicit; // A commit date is not evidence of a content review.
}

// Fail-closed self-checks: neither traversal nor a merely existing unlisted file may resolve.
for (const unsafe of ['../AGENTS.md', 'docs/../AGENTS.md', 'docs/not-allowlisted.md']) {
  try {
    assertSafeSourcePath(unsafe);
    throw new Error(`Unsafe fixture unexpectedly passed: ${unsafe}`);
  } catch (error) {
    if (String(error).includes('unexpectedly passed')) throw error;
  }
}

const documents = entries.map(([slug, sourcePath, category, status, owner, summary]) => {
  const resolved = assertSafeSourcePath(sourcePath);
  const markdown = readFileSync(resolved, 'utf8').replace(/^\uFEFF/, '');
  const relatedIssueIds = [...new Set(markdown.match(/simplylucy-[a-z0-9]+/gi) ?? [])].sort();
  const relatedDocumentSlugs = entries
    .filter(([otherSlug, otherPath]) => otherSlug !== slug && markdown.includes(otherPath))
    .map(([otherSlug]) => otherSlug);

  return {
    slug,
    title: extractTitle(markdown, sourcePath),
    category,
    status,
    owner,
    reviewedAt: extractReviewedAt(markdown, sourcePath),
    sourcePath,
    sourceRevision: gitValue(['log', '-1', '--format=%h', '--', sourcePath], 'working-tree') + (gitValue(['status', '--porcelain', '--', sourcePath], '') ? '+working-tree' : ''),
    summary,
    relatedIssueIds,
    relatedDocumentSlugs,
    headings: extractHeadings(markdown),
    markdown
  };
});

const generatedAt = new Date().toISOString();
const buildRevision = gitValue(['rev-parse', '--short', 'HEAD'], 'working-tree') + (gitValue(['status', '--porcelain'], '') ? '+working-tree' : '');
const output = `// Generated by scripts/build-knowledge-index.mjs. Do not edit manually.\n` +
  `import type { KnowledgeDocument } from './knowledgeTypes';\n\n` +
  `export const knowledgeBuild = ${JSON.stringify({ generatedAt, buildRevision }, null, 2)} as const;\n\n` +
  `export const generatedKnowledgeDocuments = ${JSON.stringify(documents, null, 2)} satisfies KnowledgeDocument[];\n`;

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, output, 'utf8');
console.log(`Generated ${documents.length} allowlisted knowledge documents (${relative(repositoryRoot, outputPath)}).`);
