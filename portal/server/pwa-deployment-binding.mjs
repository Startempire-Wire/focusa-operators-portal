import { readFileSync } from "node:fs";
import { createDeploymentVersionSource } from "./pwa-deployment-version.mjs";
/** Installation wrapper supplies both identity and protected binding path. */
export function createBoundDeploymentSource({
  installationId,
  bindingPath,
  read = readFileSync,
} = {}) {
  if (typeof installationId !== "string" || !installationId || !bindingPath)
    throw Error("explicit_deployment_installation_required");
  const value = JSON.parse(read(bindingPath, "utf8"));
  if (
    !value ||
    value.installationId !== installationId ||
    Object.keys(value).some(
      (k) =>
        ![
          "installationId",
          "appId",
          "releasePointer",
          "allowedReleaseRoot",
          "versionFile",
        ].includes(k),
    )
  )
    throw Error("deployment_installation_mismatch");
  const { installationId: bound, ...source } = value;
  return createDeploymentVersionSource(source);
}
