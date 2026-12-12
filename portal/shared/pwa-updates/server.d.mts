export type Deployment = {
  schema: "pwa-deployment.v1";
  appId: string;
  version: string;
};
export function deploymentResponse(value: Deployment): Response;
export function deploymentEventsResponse(
  value: Deployment,
  options?: { signal?: AbortSignal; leaseMs?: number },
): Response;
