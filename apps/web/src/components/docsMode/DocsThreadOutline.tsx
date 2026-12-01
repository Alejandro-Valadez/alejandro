import { useGT } from "gt-react";
import { ChevronLeftIcon, ListIcon } from "lucide-react";

import { useDocsChromePref } from "./docsChromePrefs";
import { useDocsOutline, type DocsOutlineSnapshot } from "./docsOutlineStore";

function DocsOutlineEntries({
  entries,
  jump,
}: Pick<DocsOutlineSnapshot, "entries" | "jump">) {
  return (
    <ol>
      {entries.map((entry) => (
        <li key={entry.id}>
          <button type="button" onClick={() => jump(entry)}>
            {entry.title}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** Docs' "headings" list under the open tab: one entry per substantive prompt in the thread. */
export function DocsThreadOutline({ threadKey }: { threadKey: string }) {
  const gt = useGT();
  const outline = useDocsOutline(threadKey);
  if (!outline || outline.entries.length === 0) return null;
  return (
    <nav data-docs-outline aria-label={gt("Outline")}>
      <DocsOutlineEntries entries={outline.entries} jump={outline.jump} />
    </nav>
  );
}

/** Keeps the current thread's outline reachable when the tabs sidebar is collapsed. */
export function DocsFloatingOutline({
  threadKey,
  tabsSidebarVisible,
}: {
  readonly threadKey: string | null | undefined;
  readonly tabsSidebarVisible: boolean;
}) {
  const gt = useGT();
  const outline = useDocsOutline(threadKey ?? null);
  const [outlineVisible, setOutlineVisible] = useDocsChromePref("outline");
  if (tabsSidebarVisible || !outline || outline.entries.length === 0) return null;

  return (
    <aside
      data-docs-floating-outline={outlineVisible ? "open" : "closed"}
      aria-label={gt("Outline")}
    >
      <div data-docs-floating-outline-header>
        {outlineVisible ? <span>{gt("Outline")}</span> : null}
        <button
          type="button"
          data-docs-floating-outline-toggle
          aria-label={outlineVisible ? gt("Hide outline") : gt("Show outline")}
          aria-expanded={outlineVisible}
          onClick={() => setOutlineVisible(!outlineVisible)}
        >
          {outlineVisible ? <ChevronLeftIcon /> : <ListIcon />}
        </button>
      </div>
      {outlineVisible ? (
        <nav data-docs-outline aria-label={gt("Outline")}>
          <DocsOutlineEntries entries={outline.entries} jump={outline.jump} />
        </nav>
      ) : null}
    </aside>
  );
}
