import type { HostPowerSnapshot } from "@t3tools/contracts/background";
import { ComputeLendingSettings } from "@t3tools/contracts/settings";
import * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import { describe, expect, it } from "@effect/vitest";

import { evaluateLending, inBlackout } from "./LendingPolicy.ts";

const settings = {
  ...Schema.decodeSync(ComputeLendingSettings)({}),
  enabled: true,
  timeZone: "America/Chicago",
};
const idle: HostPowerSnapshot = {
  source: "electron-main",
  idle: "true",
  idleSeconds: 15 * 60,
  locked: "false",
  suspended: false,
  onBattery: "false",
  lowPowerMode: "unknown",
  thermalState: "nominal",
  stale: false,
  updatedAt: DateTime.makeUnsafe("2026-12-10T23:00:00.000Z"),
};
// Thursday 17:00 in Chicago, after school.
const thursdayEvening = DateTime.toDateUtc(DateTime.makeUnsafe("2026-12-10T23:00:00.000Z"));

describe("evaluateLending", () => {
  it("lends only when idle, plugged in and outside school hours", () => {
    expect(evaluateLending(settings, idle, thursdayEvening)).toEqual({
      available: true,
      reason: "lending",
    });
    expect(
      evaluateLending(
        settings,
        idle,
        DateTime.toDateUtc(DateTime.makeUnsafe("2026-12-10T15:00:00.000Z")),
      ).reason,
    ).toBe("blackout");
    expect(evaluateLending(settings, { ...idle, onBattery: "true" }, thursdayEvening).reason).toBe(
      "on-battery",
    );
    expect(evaluateLending(settings, { ...idle, idleSeconds: 30 }, thursdayEvening).reason).toBe(
      "user-active",
    );
    expect(evaluateLending(settings, { ...idle, stale: true }, thursdayEvening).reason).toBe(
      "no-desktop-telemetry",
    );
    expect(evaluateLending({ ...settings, enabled: false }, idle, thursdayEvening).reason).toBe(
      "disabled",
    );
  });

  it("keeps weekends open and handles windows past midnight", () => {
    // Saturday 09:00 in Chicago.
    expect(
      inBlackout(
        settings.blackout,
        "America/Chicago",
        DateTime.toDateUtc(DateTime.makeUnsafe("2026-12-12T15:00:00Z")),
      ),
    ).toBe(false);
    expect(inBlackout(settings.blackout, "invalid/time-zone", thursdayEvening)).toBe(true);
    const night = [{ days: [5], start: "22:00", end: "06:00" }];
    // Friday 23:00 and Saturday 05:00 in Chicago fall in Friday's window.
    expect(
      inBlackout(
        night,
        "America/Chicago",
        DateTime.toDateUtc(DateTime.makeUnsafe("2026-12-12T05:00:00Z")),
      ),
    ).toBe(true);
    expect(
      inBlackout(
        night,
        "America/Chicago",
        DateTime.toDateUtc(DateTime.makeUnsafe("2026-12-12T11:00:00Z")),
      ),
    ).toBe(true);
    expect(
      inBlackout(
        night,
        "America/Chicago",
        DateTime.toDateUtc(DateTime.makeUnsafe("2026-12-12T13:00:00Z")),
      ),
    ).toBe(false);
  });
});
