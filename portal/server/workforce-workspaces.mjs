import{assertWorkerActivity}from'../shared/worker-activity.mjs';
/** Preserve dispatcher-owned assignments and append scoped read-only execution sources. */
export function projectWorkforceWorkspaces(assignments,templates,activity,installationId,saveScope){
 const source=assertWorkerActivity(activity,installationId,saveScope);
 const rows=assignments.map(a=>({id:a.publicRef??a.workspaceId??((a.originActor??'self')+':'+a.requestId),name:a.name??templates.find(t=>t.id===a.templateId)?.name??'Assigned worker',status:a.state,task:a.task,profileName:a.workspace?.template?.name??a.packetSummary?.role,businessLabel:a.workspace?.context?.name??a.context?.businessLabel??a.businessLabel,assignment:a,targets:a.workspace?.targets??a.targets??[]}));
 return [...rows,...source.workers.map(w=>({...w,id:'activity:'+w.id,assignment:null}))];
}
