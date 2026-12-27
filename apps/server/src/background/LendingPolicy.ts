import type { HostPowerSnapshot } from "@t3tools/contracts/background";
import type { ComputeLendingBlackout, ComputeLendingSettings } from "@t3tools/contracts/settings";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as ServerSettings from "../serverSettings.ts";
import * as GitVcsDriver from "../vcs/GitVcsDriver.ts";
import * as HostPowerMonitor from "./HostPowerMonitor.ts";

export type LendingReason =
  | "lending"
  | "disabled"
  | "blackout"
  | "on-battery"
  | "user-active"
  | "no-desktop-telemetry";

export interface LendingStatus {
  readonly available: boolean;
  readonly reason: LendingReason;
}

const DISABLED: LendingStatus = { available: false, reason: "disabled" };

function minutesOf(clock: string): number {
  const [hours = "0", minutes = "0"] = clock.split(":");
  return Number(hours) * 60 + Number(minutes);
}

/** Weekday (0 is Sunday) and minute of day; a blank zone uses the host zone. */
function localTime(
  now: Date,
  timeZone: string,
): { readonly day: number; readonly minute: number } | undefined {
  const format = (zone: string | undefined) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
  let parts: ReadonlyArray<Intl.DateTimeFormatPart>;
  try {
    parts = format(timeZone === "" ? undefined : timeZone);
  } catch {
    return undefined;
  }
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value ?? "";
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(part("weekday"));
  return { day, minute: Number(part("hour")) * 60 + Number(part("minute")) };
}

export function inBlackout(
  blackout: ReadonlyArray<ComputeLendingBlackout>,
  timeZone: string,
  now: Date,
): boolean {
  const local = localTime(now, timeZone);
  if (local === undefined) return true;
  const { day, minute } = local;
  const yesterday = (day + 6) % 7;
  return blackout.some((window) => {
    const start = minutesOf(window.start);
    const end = minutesOf(window.end);
    if (start <= end) return window.days.includes(day) && minute >= start && minute < end;
    // A window past midnight belongs to the day it starts on.
    return (
      (window.days.includes(day) && minute >= start) ||
      (window.days.includes(yesterday) && minute < end)
    );
  });
}

export function evaluateLending(
  settings: ComputeLendingSettings,
  power: HostPowerSnapshot,
  now: Date,
): LendingStatus {
  if (!settings.enabled) return DISABLED;
  if (inBlackout(settings.blackout, settings.timeZone, now))
    return { available: false, reason: "blackout" };
  // Only the desktop app reports idle time; without it the owner may be at the keyboard.
  if (power.stale || power.suspended || power.idleSeconds === null)
    return { available: false, reason: "no-desktop-telemetry" };
  if (settings.requireAc && power.onBattery !== "false")
    return { available: false, reason: "on-battery" };
  if (power.idleSeconds < settings.idleMinutes * 60)
    return { available: false, reason: "user-active" };
  return { available: true, reason: "lending" };
}

export class LendingPolicy extends Context.Service<
  LendingPolicy,
  {
    readonly status: Effect.Effect<LendingStatus>;
    readonly autoBorrow: Effect.Effect<boolean>;
    readonly workspaceHead: (cwd: string) => Effect.Effect<string | null>;
  }
>()("t3/background/LendingPolicy") {}

export const layer = Layer.effect(
  LendingPolicy,
  Effect.gen(function* () {
    const power = yield* HostPowerMonitor.HostPowerMonitor;
    const git = yield* GitVcsDriver.GitVcsDriver;
    const serverSettings = yield* ServerSettings.ServerSettingsService;
    const lendingSettings = serverSettings.getSettings.pipe(
      Effect.map((settings) => settings.computeLending),
      Effect.option,
    );
    const status = Effect.gen(function* () {
      const settings = yield* lendingSettings;
      if (settings._tag === "None") return DISABLED;
      const now = DateTime.toDateUtc(yield* DateTime.now);
      return evaluateLending(settings.value, yield* power.snapshot, now);
    });
    return LendingPolicy.of({
      status,
      workspaceHead: Effect.fn("LendingPolicy.workspaceHead")(
        function* (cwd) {
          const state = yield* git.statusDetailsLocal(cwd);
          if (!state.isRepo || state.hasWorkingTreeChanges) return null;
          return (yield* git.resolveCommit({ cwd, revision: "HEAD" })).commitSha;
        },
        Effect.orElseSucceed(() => null),
      ),
      autoBorrow: lendingSettings.pipe(
        Effect.map((settings) => settings._tag === "Some" && settings.value.autoBorrow),
      ),
    });
  }),
);
