export function installUpdateSafety(
  worker: ServiceWorkerGlobalScope,
  config: {
    appId: string;
    version: string;
    cachePrefix: string;
    cacheName: string;
    timeoutMs?: number;
  },
): {
  activate(options?: {
    automatic?: boolean;
    reason?: string;
  }): Promise<unknown>;
  prune(): Promise<unknown>;
};
export function findOwnedAsset(
  cacheStorage: CacheStorage,
  prefix: string,
  request: Request,
  origin: string,
): Promise<Response | undefined>;
