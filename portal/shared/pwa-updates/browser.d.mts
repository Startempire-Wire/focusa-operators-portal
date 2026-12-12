export type UpdatePolicy = {
  schema: "pwa-update-policy.v1";
  mode: "automatic" | "manual" | "interval";
  intervalMinutes: number;
};
export type UpdateState = {
  schema: string;
  appId: string;
  contextId: string;
  version: string;
  activeWorkerVersion: string | null;
  waitingWorkerVersion: string | null;
  phase: string;
  policy: UpdatePolicy;
  availableVersion: string | null;
  checkedAt: string | null;
  reason: string | null;
};
export type UpdateConfig = {
  appId: string;
  buildVersion: string;
  versionUrl?: string;
  eventsUrl?: string | null;
  serviceWorkerUrl?: string;
  scope?: string;
  defaultPolicy?: UpdatePolicy;
  settingsPaths?: string[];
  autoStart?: boolean;
};
export interface UpdateController {
  binding(): { appId: string; contextId: string; storage: "browser-device" };
  start(): Promise<void>;
  getPolicy(): UpdatePolicy;
  getState(): UpdateState;
  setPolicy(value: UpdatePolicy): { policy: UpdatePolicy; persisted: boolean };
  subscribe(fn: (state: UpdateState) => void): () => void;
  check(): Promise<unknown>;
  apply(): Promise<unknown>;
  markDirty(id: unknown, value: boolean): void;
  setBusy(id: unknown, value: boolean): void;
  dispose(): void;
}
export function createUpdateController(config: UpdateConfig): UpdateController;
