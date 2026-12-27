import { CommandId } from "@t3tools/contracts/baseSchemas";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schedule from "effect/Schedule";

import * as ProjectionStore from "../orchestration-v2/ProjectionStore.ts";
import * as ThreadManagement from "../orchestration-v2/ThreadManagementService.ts";
import { forkParked } from "../serverActivation.ts";
import * as LendingPolicy from "./LendingPolicy.ts";

export const layer = Layer.effectDiscard(
  Effect.gen(function* () {
    const policy = yield* LendingPolicy.LendingPolicy;
    const projections = yield* ProjectionStore.ProjectionStoreV2;
    const threads = yield* ThreadManagement.ThreadManagementService;
    const reclaim = Effect.fn("LendingReclaimer.reclaim")(function* () {
      if ((yield* policy.status).available) return;
      const active = yield* projections.listActiveShellIndex();
      for (const entry of active) {
        if (!entry.mayBeLive || entry.delegatedFrom == null) continue;
        const records = yield* projections.getThreadRecords(entry.id, ["runs"]);
        if (records.thread?.delegatedFrom?.borrowed == null) continue;
        for (const run of records.runs) {
          if (ThreadManagement.isTerminalRunStatus(run.status)) continue;
          yield* threads
            .interruptThread({
              projectId: entry.projectId,
              threadId: entry.id,
              runId: run.id,
              commandId: CommandId.make(`lender-reclaimed:${run.id}`),
              reason: "lender-reclaimed",
            })
            .pipe(Effect.ignoreCause({ log: true }));
        }
      }
    });
    // Read persisted runs so restart and launch/reclaim races cannot lose borrowed work.
    yield* forkParked(
      reclaim().pipe(
        Effect.ignoreCause({ log: true }),
        Effect.repeat(Schedule.spaced("10 seconds")),
      ),
    );
  }),
);
