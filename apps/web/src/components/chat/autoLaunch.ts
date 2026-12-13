import { create } from "zustand";
import type { DraftId } from "../../composerDraftStore";

// Opt in per draft. A normal thread or a restored session never silently launches work.
export const useAutoLaunch = create<{ drafts: ReadonlySet<DraftId> }>(() => ({
  drafts: new Set(),
}));

export function setAutoLaunch(id: DraftId, enabled: boolean) {
  useAutoLaunch.setState((state) => {
    const drafts = new Set(state.drafts);
    if (enabled) drafts.add(id);
    else drafts.delete(id);
    return { drafts };
  });
}

export function autoLaunchPrompt(idea: string) {
  // oxlint-disable-next-line t3code/no-untranslated-copy -- Agent instructions reference the literal MCP tool names.
  return `I want you to coordinate this idea. Review it first. If the goal or destination is ambiguous, ask one short question before making changes. Answer ordinary questions here. For project work I request one new top-level T3 thread to do the work.

Check orchestrator_capabilities, t3_environment_links and t3_project_list on available machines. Reuse a clear matching project on its own machine. Check likely existing folders before creating anything. Prefer agentbox for light work and the available Windows laptop for heavy builds, tests and Windows tasks. Respect machine availability and existing drafts. If a required machine or model is unavailable, tell me instead of moving the work silently.

For a genuinely new project use t3_project_create with an explicit fresh workspaceRoot under the chosen machine's projects directory and createWorkspaceRootIfMissing. Never initialize a repository, publish, push, deploy or overwrite files as part of setup. Choose an available model for the work, preferring Opus 5.5 for routine work and GPT-6.3 Astra Medium for complex work. Expand my idea into a concise brief with constraints and verification, preserving my intent and approval requirements. Use t3_thread_launch with the chosen environment, project, model and brief. Return the thread link, folder, machine and model. Do not implement in the scratch folder or launch duplicates.

My idea
${idea}`;
}
