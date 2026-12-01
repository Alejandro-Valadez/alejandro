import { useGT } from "gt-react";

import { useDocsOutline } from "./docsOutlineStore";

/** Docs' "headings" list under the open tab: one entry per substantive prompt in the thread. */
export function DocsThreadOutline({ threadKey }: { threadKey: string }) {
  const gt = useGT();
  const outline = useDocsOutline(threadKey);
  if (!outline || outline.entries.length === 0) return null;
  return (
    <nav data-docs-outline aria-label={gt("Outline")}>
      <ol>
        {outline.entries.map((entry) => (
          <li key={entry.id}>
            <button type="button" onClick={() => outline.jump(entry)}>
              {entry.title}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
