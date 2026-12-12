import type { UpdateConfig, UpdateController } from "./browser.mjs";
export type PwaUpdates = {
  appId: string;
  contextId: string;
  controller: UpdateController;
  control: { catalog(): unknown; execute(request: unknown): Promise<unknown> };
  webMcpRegistered: boolean;
  dispose(): void;
};
export function startPwaUpdates(config: UpdateConfig): PwaUpdates | null;
