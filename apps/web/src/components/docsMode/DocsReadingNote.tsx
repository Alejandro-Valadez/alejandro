import * as Schema from "effect/Schema";
import { useGT } from "gt-react";
import { CheckIcon } from "lucide-react";
import { memo } from "react";

import { useLocalStorage } from "../../hooks/useLocalStorage";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import {
  deriveDocsReadingNote,
  docsNoteAuthor,
  type DocsReadingNoteLine,
} from "./docsReadingNotes";

const RESOLVED_LIMIT = 400;
const ResolvedNotes = Schema.Array(Schema.String);

function useResolvedNotes() {
  return useLocalStorage<ReadonlyArray<string>, ReadonlyArray<string>>(
    "docs_resolved_reading_notes",
    [],
    ResolvedNotes,
  );
}

/** A Docs-style comment in the page margin that sums up a long reply for a quick read. */
export const DocsReadingNote = memo(function DocsReadingNote({
  messageId,
  text,
}: {
  messageId: string;
  text: string;
}) {
  const gt = useGT();
  const [resolved, setResolved] = useResolvedNotes();
  if (resolved.includes(messageId)) return null;
  const lines = deriveDocsReadingNote(text);
  if (!lines) return null;
  const author = docsNoteAuthor(messageId);
  const label = (line: DocsReadingNoteLine) => {
    switch (line.kind) {
      case "next":
        return gt("Do first");
      case "gist":
        return gt("Gist");
      case "steps":
        return gt("{count} steps", { count: line.count ?? 0 });
      case "time":
        return gt("Time");
      case "done":
        return gt("Win");
    }
  };
  return (
    <aside
      data-docs-reading-note
      aria-label={gt("Reading note from {name}", { name: author.name })}
    >
      <header>
        <span data-docs-note-avatar style={{ background: author.color }} aria-hidden="true">
          {author.name.charAt(0)}
        </span>
        <span data-docs-note-byline>
          <strong>{author.name}</strong>
          <small>{gt("Reading note")}</small>
        </span>
        <SharedTooltipTrigger
          render={
            <button
              type="button"
              data-docs-note-resolve
              aria-label={gt("Resolve")}
              onClick={() =>
                setResolved((current) => [...current, messageId].slice(-RESOLVED_LIMIT))
              }
            >
              <CheckIcon />
            </button>
          }
          label={gt("Resolve")}
          side="top"
        />
      </header>
      <ul>
        {lines.map((line) => (
          <li key={line.kind} data-docs-note-kind={line.kind}>
            <b>{label(line)}</b> {line.text}
          </li>
        ))}
      </ul>
    </aside>
  );
});
