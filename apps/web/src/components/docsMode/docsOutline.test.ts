import { describe, expect, it } from "vite-plus/test";

import type { MessagesTimelineRow } from "../chat/MessagesTimeline.logic";
import {
  deriveDocsOutlineTree,
  docsReplyHeadings,
  DOCS_OUTLINE_TOTAL_LIMIT,
  resolveDocsOutlineActiveId,
} from "./docsOutline";

function message(id: string, role: "user" | "assistant", text: string) {
  return { kind: "message", id, message: { role, text } } as unknown as MessagesTimelineRow;
}

describe("docsReplyHeadings", () => {
  it("lists # and ## headings outside code, minus report boilerplate", () => {
    expect(
      docsReplyHeadings(
        [
          "# Root cause of the flash",
          "Some text.",
          "```md",
          "## Not a heading",
          "```",
          "## Summary",
          "### Too deep to list",
          "## **Fix** in `LoginPage`",
          "## Next steps:",
          "## Root cause of the flash",
        ].join("\n"),
      ),
    ).toEqual(["Root cause of the flash", "Fix in LoginPage"]);
  });
});

describe("deriveDocsOutlineTree", () => {
  const rows = [
    message("u1", "user", "Fix the login page so it stops flashing"),
    message("a1", "assistant", "Looking."),
    message("a2", "assistant", "# Root cause here\n## The fix applied\n## Third heading here"),
    message("u2", "user", "Now add dark mode to the settings page"),
    message("a3", "assistant", "Done, no headings."),
  ];
  const items = [
    {
      id: "u1",
      rowIndex: 0,
      userText: "Fix the login page so it stops flashing",
      assistantText: "# Root cause here\n## The fix applied\n## Third heading here",
    },
    {
      id: "u2",
      rowIndex: 3,
      userText: "Now add dark mode to the settings page",
      assistantText: "Done, no headings.",
    },
  ];

  it("nests at most two reply headings under each prompt, pointing at the final reply", () => {
    expect(
      deriveDocsOutlineTree(items, rows).map(({ id, level, targetId, title }) => ({
        id,
        level,
        targetId,
        title,
      })),
    ).toEqual([
      { id: "u1", level: 1, targetId: "u1", title: "Fix the login page so it stops flashing" },
      { id: "u1#0", level: 2, targetId: "a2", title: "Root cause here" },
      { id: "u1#1", level: 2, targetId: "a2", title: "The fix applied" },
      { id: "u2", level: 1, targetId: "u2", title: "Now add dark mode to the settings page" },
    ]);
  });

  it("never lets headings push the outline past its cap", () => {
    const many = Array.from({ length: 13 }, (_, index) => ({
      id: `u${index}`,
      rowIndex: index * 2,
      userText: `Please handle the numbered task ${index} carefully`,
      assistantText: "## First real heading\n## Second real heading",
    }));
    const manyRows = many.flatMap((item) => [
      message(item.id, "user", item.userText),
      message(`${item.id}-reply`, "assistant", item.assistantText),
    ]);
    const outline = deriveDocsOutlineTree(many, manyRows);
    expect(outline.length).toBeLessThanOrEqual(DOCS_OUTLINE_TOTAL_LIMIT);
    expect(outline.filter((entry) => entry.level === 1)).toHaveLength(8);
  });

  it("marks the prompt whose turn is in view", () => {
    const outline = deriveDocsOutlineTree(items, rows);
    expect(resolveDocsOutlineActiveId(outline, null)).toBeNull();
    expect(resolveDocsOutlineActiveId(outline, 0)).toBe("u1");
    expect(resolveDocsOutlineActiveId(outline, 2)).toBe("u1");
    expect(resolveDocsOutlineActiveId(outline, 3)).toBe("u2");
    // Scrolled to the end, the last turn is the one being read.
    expect(resolveDocsOutlineActiveId(outline, 0, true)).toBe("u2");
  });
});
