import { generatedKnowledgeDocuments, knowledgeBuild } from './knowledgeCatalog.generated';
import type { KnowledgeCategory, KnowledgeDocument } from './knowledgeTypes';

export const DEFAULT_KNOWLEDGE_SLUG = 'chief-of-staff';
export const knowledgeDocuments: KnowledgeDocument[] = generatedKnowledgeDocuments;
export { knowledgeBuild };

export const knowledgeCategories: Array<{ value: 'all' | KnowledgeCategory; label: string }> = [
  { value: 'all', label: 'All knowledge' },
  { value: 'strategy', label: 'Strategy' },
  { value: 'portfolio', label: 'Portfolio' },
  { value: 'communication', label: 'Communication' },
  { value: 'product', label: 'Product' },
  { value: 'operations', label: 'Operations' },
  { value: 'security', label: 'Security' }
];

export const sourcePathToSlug = Object.fromEntries(
  knowledgeDocuments.map((document) => [document.sourcePath, document.slug])
);

export function getKnowledgeDocument(slug: string): KnowledgeDocument | undefined {
  return knowledgeDocuments.find((document) => document.slug === slug);
}

export function searchKnowledgeDocuments(query: string, category: 'all' | KnowledgeCategory): KnowledgeDocument[] {
  const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  return knowledgeDocuments.filter((document) => {
    if (category !== 'all' && document.category !== category) return false;
    if (!terms.length) return true;
    const haystack = [
      document.title,
      document.summary,
      document.category,
      document.status,
      document.owner,
      document.sourcePath,
      ...document.relatedIssueIds,
      ...document.headings.map((heading) => heading.text),
      document.markdown
    ].join('\n').toLocaleLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}
