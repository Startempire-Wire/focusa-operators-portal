// Private team control only. Actor must come from the authenticated bridge,
// never from caller JSON. Source execution/receipt authority remains native Pi.
const decodePath=path=>{try{return decodeURIComponent(path)}catch{return path}};
export async function readPiTeam({ consumer, actor, method, path }) {
  path=decodePath(path);
  if (path === '/api/chat/team/sessions') {
    return method === 'GET' ? consumer.list(actor) : { status: 405, body: { error: 'method_not_allowed' } };
  }
  const receipt = path.match(/^\/api\/chat\/team\/sessions\/([A-Za-z0-9][A-Za-z0-9._:-]{0,127})\/receipts\/([A-Za-z0-9][A-Za-z0-9._:-]{0,127})$/);
  if (receipt) return method === 'GET' ? consumer.receipt(actor, receipt[1], receipt[2]) : { status: 405, body: { error: 'method_not_allowed' } };
  const message = path.match(/^\/api\/chat\/team\/sessions\/([A-Za-z0-9][A-Za-z0-9._:-]{0,127})\/messages$/);
  if (message && method === 'POST') return null; // server's origin/body guards run first
  return { status: 404, body: { error: 'not_found' } };
}
export function piTeamMessageSession(path) {
  return decodePath(path).match(/^\/api\/chat\/team\/sessions\/([A-Za-z0-9][A-Za-z0-9._:-]{0,127})\/messages$/)?.[1] ?? null;
}
