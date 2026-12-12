export type KnowledgeCategory =
  | 'strategy'
  | 'portfolio'
  | 'communication'
  | 'product'
  | 'operations'
  | 'security';

export type KnowledgeStatus = 'canonical' | 'active' | 'provisional' | 'reference' | 'superseded';

export type KnowledgeHeading = {
  depth: number;
  text: string;
  anchor: string;
};

export type KnowledgeDocument = {
  slug: string;
  title: string;
  category: KnowledgeCategory;
  status: KnowledgeStatus;
  owner: string;
  reviewedAt?: string;
  sourcePath: string;
  sourceRevision: string;
  summary: string;
  relatedIssueIds: string[];
  relatedDocumentSlugs: string[];
  headings: KnowledgeHeading[];
  markdown: string;
};

export type InlineToken = {
  type: 'text' | 'code' | 'strong' | 'emphasis' | 'link';
  text: string;
  href?: string;
  external?: boolean;
};

export type MarkdownListItem = {
  tokens: InlineToken[];
  children?: Array<{ ordered: boolean; items: MarkdownListItem[] }>;
};

export type MarkdownBlock =
  | { type: 'heading'; depth: number; anchor: string; tokens: InlineToken[] }
  | { type: 'paragraph'; tokens: InlineToken[] }
  | { type: 'quote'; tokens: InlineToken[] }
  | { type: 'code'; language?: string; text: string }
  | { type: 'list'; ordered: boolean; items: MarkdownListItem[] }
  | { type: 'table'; headers: InlineToken[][]; rows: InlineToken[][][] }
  | { type: 'rule' };
