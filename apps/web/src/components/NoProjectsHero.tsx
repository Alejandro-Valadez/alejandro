import { workspaceAreaProps } from "../lib/workspaceFocus";
import { T, useGT } from "gt-react";
import { MessageSquareDashedIcon, PlusIcon } from "lucide-react";

import { openCommandPalette } from "../commandPaletteBus";
import { isElectron } from "../env";
import { useClientSettings } from "../hooks/useSettings";
import { useScratchProject } from "../hooks/useScratchProject";
import { usePrimaryEnvironmentId } from "../state/environments";
import { Button } from "./ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "./ui/empty";
import { SidebarInset } from "./ui/sidebar";
import { DocsModeRuler, DocsModeToolbar } from "./docsMode/DocsModeToolbar";
import { WorkspacePageHeader } from "./WorkspacePageHeader";

export function NoProjectsHero() {
  const primaryEnvironmentId = usePrimaryEnvironmentId();
  const { scratchEnvironmentId, startScratchThread } = useScratchProject();
  const scratchTargetEnvironmentId = scratchEnvironmentId(primaryEnvironmentId);
  return (
    <NoProjectsHeroView
      onAddProject={() => openCommandPalette({ open: "add-project" })}
      onStartWithoutProject={
        scratchTargetEnvironmentId === null
          ? undefined
          : () => void startScratchThread(scratchTargetEnvironmentId)
      }
    />
  );
}

export function NoProjectsHeroView({
  onAddProject: addProject,
  onStartWithoutProject: startWithoutProject,
}: {
  onAddProject: () => void;
  /** Undefined when no machine can host a thread without a project. */
  onStartWithoutProject: (() => void) | undefined;
}) {
  const gt = useGT();
  const docsMode = useClientSettings((settings) => settings.workspaceLayout === "docs");
  const contentArea = workspaceAreaProps("home", 1, gt`Home`);

  return (
    <SidebarInset
      {...contentArea}
      role="main"
      className="h-dvh min-h-0 overflow-hidden overscroll-y-none"
    >
      {docsMode ? (
        <DocsModeToolbar
          title={gt`Untitled document`}
          onNewThread={startWithoutProject}
          onAddProject={addProject}
        />
      ) : null}
      {docsMode ? <DocsModeRuler /> : null}
      <div
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden bg-background"
        data-docs-landing={docsMode || undefined}
      >
        {/* The desktop window only moves where CSS opts in, so keep a titlebar strip. */}
        {isElectron && !docsMode ? <WorkspacePageHeader electron /> : null}
        <Empty size="hero" className="flex-1">
          <div className="w-full max-w-lg px-8 py-12">
            <EmptyHeader className="max-w-none">
              <EmptyTitle>
                <T>What should we work on?</T>
              </EmptyTitle>
              <EmptyDescription>
                {startWithoutProject === undefined
                  ? gt`Add a project to start your first thread.`
                  : gt`Add a project, or start without one.`}
              </EmptyDescription>
              <div className="mt-6 flex justify-center gap-2">
                <Button size="sm" onClick={addProject}>
                  <PlusIcon className="size-4" />
                  <T>Add project</T>
                </Button>
                {startWithoutProject ? (
                  <Button size="sm" variant="outline" onClick={startWithoutProject}>
                    <MessageSquareDashedIcon className="size-4" />
                    <T>Start without a project</T>
                  </Button>
                ) : null}
              </div>
            </EmptyHeader>
          </div>
        </Empty>
      </div>
    </SidebarInset>
  );
}
