/** Graphite's thread rows, used until the user arranges their own. */
const GRAPHITE_ROW_LAYOUT: Readonly<Record<string, ReadonlyArray<string>>> = {
  top: ["agents", "spacer", "time"],
  middle: ["title"],
  bottom: [
    "projectName",
    "environment:wide",
    "spacer",
    "terminals",
    "subagents",
    "pullRequest",
    "issues",
  ],
  hidden: ["projectIcon", "branch:wide"],
};

export function graphiteRowLayout(stored: Readonly<Record<string, ReadonlyArray<string>>>) {
  return Object.keys(stored).length === 0 ? GRAPHITE_ROW_LAYOUT : stored;
}
