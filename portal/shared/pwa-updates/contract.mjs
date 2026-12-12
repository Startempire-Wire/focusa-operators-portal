export const POLICY_SCHEMA = "pwa-update-policy.v1";
export const DEFAULT_POLICY = Object.freeze({
  schema: POLICY_SCHEMA,
  mode: "automatic",
  intervalMinutes: 180,
});
export const MODES = Object.freeze(["automatic", "manual", "interval"]);
export function validatePolicy(value) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    value.schema !== POLICY_SCHEMA ||
    !MODES.includes(value.mode) ||
    !Number.isInteger(value.intervalMinutes) ||
    value.intervalMinutes < 15 ||
    value.intervalMinutes > 10080 ||
    Object.keys(value).some(
      (k) => !["schema", "mode", "intervalMinutes"].includes(k),
    )
  )
    throw Error("invalid_update_policy");
  return Object.freeze({
    schema: POLICY_SCHEMA,
    mode: value.mode,
    intervalMinutes: value.intervalMinutes,
  });
}
export function policyOrDefault(value, fallback = DEFAULT_POLICY) {
  try {
    return validatePolicy(value);
  } catch {
    return validatePolicy(fallback);
  }
}
export function isIdentifier(value) {
  return (
    typeof value === "string" &&
    /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/.test(value)
  );
}
export function deploymentFor(value, appId) {
  return value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    isIdentifier(appId) &&
    isIdentifier(value.appId) &&
    value.schema === "pwa-deployment.v1" &&
    value.appId === appId &&
    isIdentifier(value.version) &&
    Object.keys(value).every((k) => ["schema", "appId", "version"].includes(k))
    ? value
    : null;
}
