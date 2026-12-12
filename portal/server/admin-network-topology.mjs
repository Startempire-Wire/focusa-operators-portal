/** Pure projection of the already admitted administrator DTO. Never collect,
 * discover services, grant access, or infer live connections from assignments. */
import{createHash}from'node:crypto';
export const NETWORK_NODE_LIMIT=240,NETWORK_EDGE_LIMIT=480;
const digest=value=>createHash('sha256').update(value).digest('hex').slice(0,24);
const observation=row=>({state:row.state,observedAt:row.observedAt??null,source:row.source??null,freshness:row.freshness??'unknown'});
export function deriveAdminNetworkTopology({devices,connections}){
 const nodes=[],edges=[],nodeIds=new Set(),edgeIds=new Set();
 const addNode=node=>{if(!nodeIds.has(node.id)){nodeIds.add(node.id);nodes.push(node);}};
 const addEdge=edge=>{const id='edge:'+digest([edge.kind,edge.from,edge.to,edge.label??''].join('\0'));if(!edgeIds.has(id)){edgeIds.add(id);edges.push({id,...edge});}};
 // Preserve every admitted device first, so bounded detail never removes the
 // parent of a service link or makes an omitted computer look unassigned.
 for(const device of devices)addNode({id:'device:'+device.deviceId,kind:'device',label:device.label,deviceId:device.deviceId,...observation(device)});
 for(const device of devices)for(const agent of device.agents){const id='agent:'+agent.agentId;addNode({id,kind:'agent',label:agent.label??'Assigned assistant',deviceId:device.deviceId,...observation(agent)});addEdge({kind:'assigned-to',from:id,to:'device:'+device.deviceId,label:'Assigned assistant',state:'configured',observedAt:null,source:'Explicit installation assignment',freshness:'unknown',basis:'assignment'});}
 for(const device of devices)for(const component of device.software){const id='component:'+digest(device.deviceId+'\0'+component.name);addNode({id,kind:'component',label:component.name,deviceId:device.deviceId,...observation(component)});addEdge({kind:'installed-on',from:id,to:'device:'+device.deviceId,label:'Recorded software',...observation(component),basis:component.observedAt&&component.source?'observed-check':'configuration'});}
 for(const connection of connections)addEdge({kind:'device-connection',from:'device:'+connection.fromDeviceId,to:'device:'+connection.toDeviceId,label:connection.label??null,...observation(connection),basis:connection.state==='configured'||!connection.observedAt||!connection.source?'configuration':'observed-check'});
 const visibleNodes=nodes.slice(0,NETWORK_NODE_LIMIT),shownIds=new Set(visibleNodes.map(node=>node.id));
 const visibleEdges=edges.filter(edge=>shownIds.has(edge.from)&&shownIds.has(edge.to)).slice(0,NETWORK_EDGE_LIMIT);
 return{schema:'portal-network-topology.v1',nodes:visibleNodes,edges:visibleEdges,coverage:{complete:false,nodeLimit:NETWORK_NODE_LIMIT,edgeLimit:NETWORK_EDGE_LIMIT,nodesInAdmittedView:nodes.length,edgesInAdmittedView:edges.length,nodesShown:visibleNodes.length,edgesShown:visibleEdges.length,truncated:visibleNodes.length<nodes.length||visibleEdges.length<edges.length,message:'Derived only from this account’s admitted assigned-computer records. Assignments and configured links are not proof of live reachability or completed business work. Original lists remain available.'}};
}
