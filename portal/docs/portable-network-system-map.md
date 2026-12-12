# Protected portable Network & System map

This is an additive read-only view over the existing assigned administrator record owner. It is not network discovery, device enrollment, a new role system, a connectivity guarantee or business-operation authority. Product version stays 0.1.0-dev.3; `schemaVersion: 1` and `network.read` remain the existing contract.

## One canonical owner, multiple adapters

- Protected API: `GET /api/chat/technical/network`.
- Private CLI/typed client: `network.read`, technical scope enabled and the server-assigned actor required.
- Optional WebMCP facade: `portal.network.read` calls that same typed operation. Registration in a browser is not a permission grant; unavailable native WebMCP does not disable API/CLI.
- Human view: `/system`, with `/team/computers` retained. The menu and typed technical catalog require the server capability `network.canRead`. The data-free capability bootstrap does not require business-board access.
- Normal inter-product work uses the operation owner's approved typed API/CLI adapters, not browser clicking. The graph/UI is another read adapter, not the authority or source.

`createAdminNetworkView.canRead(actor)` performs the same explicit role admission without invoking the collector. The protected API rechecks role admission before every source read. Public business branding never chooses an actor, device allowlist, source or permission.

## Additive DTO

The existing devices, connections and software-acknowledgment lists remain intact. Two new fields are returned by that same read:

- `topology`: `{schema:'portal-network-topology.v1', nodes, edges, coverage}`.
- Each node: `{id,kind,label,deviceId,state,observedAt,source,freshness}`; kind is device, agent or component. Device IDs are `device:<deviceId>`, agents `agent:<agentId>`, and components use a 24-character SHA-256 prefix of `deviceId + NUL + software.name`.
- Each edge: `{id,kind,from,to,label,state,observedAt,source,freshness,basis}`; kinds are assigned-to, installed-on or device-connection. Basis is assignment, configuration or observed-check. Setup assignments retain null observation dates, rather than inventing a fresh connection check.
- Graph coverage always says `complete:false`; `nodeLimit:240`, `edgeLimit:480`, admitted/shown counts, `truncated` and a qualification. All admitted devices are retained before bounded agent/component detail. Edges never point to omitted nodes. Original lists remain available when a map is truncated.
- `resources`: `{id,label,href,deviceId,nodeId}[]`; each link targets the explicit device node. Service reachability is not inferred from the presence of a link.

Topology is derived only after original administrator/device admission and metadata sanitization. A collector cannot assign new operators, introduce devices, appoint assistants or provide service URLs. A failed or malformed private-network response leaves mesh connectivity unknown. Separately observed local service-manager liveness remains available and is not relabelled as mesh reachability.

## Trusted setup service links

Approved setup may supply `coreOptions.network.serviceLinks`, at most 100 rows:

```json
[{"id":"office-console","label":"Example office console","href":"https://office.example.test/console","deviceId":"cloud-one"}]
```

This is a synthetic shape example, not an enabled service or default client binding. Each row must have exactly id, label, href and deviceId, refer to an assigned device, and have a unique id and normalized URL. Only HTTPS without credentials, query or fragment is allowed; malformed, control-character, secret-shaped, duplicate or foreign rows reject configuration before any collector runs. No URL is inferred from software names or a prior client. Output adds `nodeId:'device:'+deviceId`.

These settings belong to the protected installation binding and established operator configuration process. They are not exposed as business branding and do not create an editable role grant or silently activate a link. Opening a service URL is explicit human navigation and does not bypass that service's own authorization.

## Verification boundary

Offline fixtures cover two unrelated installations, pre-read denial, adversarial links, bounded/no-dangling graph output, configured versus observed edges, mesh failure with retained local service observations, exact topology/resource parity across local HTTP/private CLI/fake document WebMCP, profile timezone/locale and source-template closure. Fake document registration tests do not prove native browser WebMCP support. No live collection, service restart, provisioning, permission change, customer enrollment, deployment, packaging or device test was performed by this source work.
