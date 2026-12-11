import {
  EnvironmentId,
  GitCommandError,
  ThreadId,
  RunId,
  MessageId,
  type OrchestrationV2Run,
  ComputeLendingSettings,
  type HostPowerSnapshot,
} from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as HostPowerMonitor from "./HostPowerMonitor.ts";
import * as GitVcsDriver from "../vcs/GitVcsDriver.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as LendingReclaimer from "./LendingReclaimer.ts";
import * as LendingPolicy from "./LendingPolicy.ts";
import * as ProjectionStore from "../orchestration-v2/ProjectionStore.ts";
import * as ThreadManagement from "../orchestration-v2/ThreadManagementService.ts";
import { idleThreadProjection, liveThreadShell } from "../mcp/McpToolAccess.testkit.ts";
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

it.effect("reclaims persisted borrowed runs after startup without stopping ordinary work", () =>
  Effect.gen(function* () {
    const stopped = yield* Queue.unbounded<RunId>();
    const borrowedId = ThreadId.make("borrowed");
    const ordinaryId = ThreadId.make("ordinary");
    const borrowedShell = {
      ...liveThreadShell(borrowedId),
      delegatedFrom: {
        environmentId: EnvironmentId.make("borrower"),
        threadId: ThreadId.make("parent"),
        title: "Parent",
        borrowed: { headCommit: "abc" },
      },
    };
    const ordinaryShell = liveThreadShell(ordinaryId);
    const run = (id: string, status: OrchestrationV2Run["status"]): OrchestrationV2Run => ({
      id: RunId.make(id),
      threadId: borrowedId,
      ordinal: 1,
      providerInstanceId: borrowedShell.providerInstanceId,
      modelSelection: borrowedShell.modelSelection,
      providerThreadId: null,
      userMessageId: MessageId.make(id),
      rootNodeId: null,
      activeAttemptId: null,
      status,
      requestedAt: idle.updatedAt,
      startedAt: null,
      completedAt: null,
      checkpointId: null,
      contextHandoffId: null,
    });
    const projection = {
      ...idleThreadProjection(borrowedShell),
      runs: [run("finished", "completed"), run("running", "running"), run("queued", "queued")],
    };
    yield* Layer.build(
      LendingReclaimer.layer.pipe(
        Layer.provide(
          Layer.mergeAll(
            Layer.mock(LendingPolicy.LendingPolicy)({
              status: Effect.succeed({ available: false, reason: "user-active" }),
            }),
            Layer.mock(ProjectionStore.ProjectionStoreV2)({
              listActiveShellIndex: () =>
                Effect.succeed([
                  { ...borrowedShell, mayBeLive: true, hasRemoteTasks: false },
                  { ...ordinaryShell, mayBeLive: true, hasRemoteTasks: false },
                ]),
              getThreadRecords: () => Effect.succeed(projection),
            }),
            Layer.mock(ThreadManagement.ThreadManagementService)({
              interruptThread: (input) => {
                expect(input.threadId).toBe(borrowedId);
                expect(input.runId).toBeDefined();
                return Queue.offer(stopped, input.runId!).pipe(
                  Effect.as({ type: "no_active_run" as const }),
                );
              },
            }),
          ),
        ),
      ),
    );
    expect(yield* Queue.take(stopped)).toBe("running");
    expect(yield* Queue.take(stopped)).toBe("queued");
    expect(yield* Queue.size(stopped)).toBe(0);
  }).pipe(Effect.scoped),
);

it.effect("borrows only a clean checkout and refuses an unreadable workspace", () =>
  Effect.gen(function* () {
    const dirty = yield* Ref.make(false);
    const readable = yield* Ref.make(true);
    const context = yield* Layer.build(
      LendingPolicy.layer.pipe(
        Layer.provide(
          Layer.mergeAll(
            ServerSettings.layerTest(),
            Layer.mock(HostPowerMonitor.HostPowerMonitor)({ snapshot: Effect.succeed(idle) }),
            Layer.mock(GitVcsDriver.GitVcsDriver)({
              statusDetailsLocal: () =>
                Effect.gen(function* () {
                  if (!(yield* Ref.get(readable)))
                    return yield* new GitCommandError({
                      operation: "status",
                      command: "git status",
                      cwd: "/repo",
                      detail: "unreadable",
                    });
                  return {
                    isRepo: true,
                    hasOriginRemote: true,
                    isDefaultBranch: true,
                    branch: "main",
                    upstreamRef: "origin/main",
                    hasWorkingTreeChanges: yield* Ref.get(dirty),
                    workingTree: { files: [], insertions: 0, deletions: 0 },
                    hasUpstream: true,
                    aheadCount: 0,
                    behindCount: 0,
                    aheadOfDefaultCount: 0,
                  };
                }),
              resolveCommit: () => Effect.succeed({ commitSha: "clean-head" }),
            }),
          ),
        ),
      ),
    );
    const policy = Context.get(context, LendingPolicy.LendingPolicy);
    expect(yield* policy.workspaceHead("/repo")).toBe("clean-head");
    yield* Ref.set(dirty, true);
    expect(yield* policy.workspaceHead("/repo")).toBeNull();
    yield* Ref.set(dirty, false);
    yield* Ref.set(readable, false);
    expect(yield* policy.workspaceHead("/repo")).toBeNull();
  }).pipe(Effect.scoped),
);
