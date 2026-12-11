import type {
  ComputeLendingBlackout,
  ComputeLendingSettings,
  HostPowerSnapshot,
} from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Schedule from "effect/Schedule";

import * as ServerSettings from "../serverSettings.ts";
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

/** Weekday (0 is Sunday) and minute of day in `timeZone`, or this machine's zone when it is blank or unknown. */
function localTime(now: Date, timeZone: string): { readonly day: number; readonly minute: number } {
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
    parts = format(undefined);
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
  const { day, minute } = localTime(now, timeZone);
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
    /** Runs `stop` once this machine stops lending: borrowed work hands the machine back. */
    readonly trackBorrowed: (key: string, stop: Effect.Effect<void>) => Effect.Effect<void>;
  }
>()("t3/background/LendingPolicy") {}

const RECHECK_INTERVAL = "10 seconds";

export const layer = Layer.effect(
  LendingPolicy,
  Effect.gen(function* () {
    const power = yield* HostPowerMonitor.HostPowerMonitor;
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
    type Stops = Map<string, Effect.Effect<void>>;
    const borrowed = yield* Ref.make<Stops>(new Map());
    const wasLending = yield* Ref.make(false);

    yield* Effect.gen(function* () {
      const next = yield* status;
      const before = yield* Ref.getAndSet(wasLending, next.available);
      if (next.available || !before) return;
      const stops = yield* Ref.getAndSet(borrowed, new Map() as Stops);
      if (stops.size === 0) return;
      yield* Effect.logInfo("lending.reclaimed", { reason: next.reason, threads: stops.size });
      yield* Effect.forEach(stops.values(), (stop) => stop.pipe(Effect.ignore), {
        concurrency: "unbounded",
        discard: true,
      });
    }).pipe(Effect.repeat(Schedule.spaced(RECHECK_INTERVAL)), Effect.forkScoped);

    return LendingPolicy.of({
      status,
      autoBorrow: lendingSettings.pipe(
        Effect.map((settings) => settings._tag === "Some" && settings.value.autoBorrow),
      ),
      trackBorrowed: Effect.fn("LendingPolicy.trackBorrowed")((key, stop) =>
        Ref.update(borrowed, (current) => new Map(current).set(key, stop)),
      ),
    });
  }),
);
