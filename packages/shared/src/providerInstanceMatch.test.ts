import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { describe, expect, it } from "vite-plus/test";

import { matchProviderInstance } from "./providerInstanceMatch.ts";

const claude = ProviderDriverKind.make("claudeAgent");
const codex = ProviderDriverKind.make("codex");
const here = [
  { instanceId: ProviderInstanceId.make("claudeAgent"), driver: claude, displayName: "Claude" },
  {
    instanceId: ProviderInstanceId.make("claudeAgent_hub"),
    driver: claude,
    displayName: "Claude Hub",
  },
  { instanceId: ProviderInstanceId.make("codex_hub"), driver: codex, displayName: "Codex Hub" },
];

describe("matchProviderInstance", () => {
  it("maps another machine's instance to the same driver and display name here", () => {
    expect(
      matchProviderInstance(here, {
        instanceId: ProviderInstanceId.make("claudeAgent_agentbox_hub"),
        driver: claude,
        displayName: "Claude Hub",
      })?.instanceId,
    ).toBe("claudeAgent_hub");
  });

  it("keeps an id that exists here and falls back to the driver's first instance", () => {
    expect(
      matchProviderInstance(here, { instanceId: ProviderInstanceId.make("claudeAgent") })
        ?.instanceId,
    ).toBe("claudeAgent");
    expect(
      matchProviderInstance(here, {
        instanceId: ProviderInstanceId.make("claudeAgent_work"),
        driver: claude,
        displayName: "Claude Work",
      })?.instanceId,
    ).toBe("claudeAgent");
    expect(
      matchProviderInstance(here, {
        instanceId: ProviderInstanceId.make("claudeAgent"),
        driver: codex,
        displayName: null,
      })?.instanceId,
    ).toBe("codex_hub");
    expect(
      matchProviderInstance(here, {
        instanceId: ProviderInstanceId.make("cursor"),
        driver: ProviderDriverKind.make("cursor"),
      }),
    ).toBeUndefined();
  });
});
