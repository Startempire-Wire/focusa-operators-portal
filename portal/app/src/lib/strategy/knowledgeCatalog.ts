import type {KnowledgeDocument,KnowledgeCategory} from './knowledgeTypes';
/** No customer documents are bundled. ReferenceLibrary supplies authorized documents. */
export const knowledgeDocuments:KnowledgeDocument[]=[];
export const knowledgeCategories:{value:KnowledgeCategory;label:string}[]=[];
export function searchKnowledgeDocuments(query:string,category:KnowledgeCategory|'all'='all',documents:KnowledgeDocument[]=knowledgeDocuments){const q=query.toLocaleLowerCase().trim();return documents.filter(d=>(category==='all'||d.category===category)&&(d.title+' '+d.summary).toLocaleLowerCase().includes(q));}
