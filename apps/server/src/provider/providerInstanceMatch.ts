import type { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts";

export interface ProviderInstanceCandidate {
  readonly instanceId: ProviderInstanceId;
  readonly driver: ProviderDriverKind;
  readonly displayName?: string | undefined;
}

/**
 * The instance here that stands in for one named on another machine. Instance ids are
 * per-machine settings keys, so the same account can carry different ids on each side:
 * keep the id when it exists, else take the same driver, preferring the same display name.
 */
export function matchProviderInstance<C extends ProviderInstanceCandidate>(
  candidates: ReadonlyArray<C>,
  wanted: {
    readonly instanceId: ProviderInstanceId;
    readonly driver?: ProviderDriverKind | undefined;
    readonly displayName?: string | undefined;
  },
): C | undefined {
  const exact = candidates.find((candidate) => candidate.instanceId === wanted.instanceId);
  if (exact !== undefined || wanted.driver === undefined) return exact;
  const sameDriver = candidates.filter((candidate) => candidate.driver === wanted.driver);
  return (
    (wanted.displayName === undefined
      ? undefined
      : sameDriver.find((candidate) => candidate.displayName === wanted.displayName)) ??
    sameDriver[0]
  );
}
