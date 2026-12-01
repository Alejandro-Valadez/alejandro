import { describe, expect, it, vi } from "vite-plus/test";

import { fakeTimers } from "../../test/render";
import { tickTextContent } from "./tickTextContent";

describe("tickTextContent", () => {
  it("rewrites a running label in its own text node, without a child-list change", async () => {
    using _timers = fakeTimers();
    const label = document.createElement("span");
    document.body.append(label);
    using _label = { [Symbol.dispose]: () => label.remove() };
    let seconds = 0;
    const stop = tickTextContent(() => `${seconds++}s`, true)(label);
    const text = label.firstChild;
    const childListChanges: MutationRecord[] = [];
    const observer = new MutationObserver((records) =>
      childListChanges.push(...records.filter((record) => record.type === "childList")),
    );
    observer.observe(label, { childList: true, characterData: true, subtree: true });

    vi.advanceTimersByTime(3_000);
    await Promise.resolve();
    observer.disconnect();
    stop?.();

    expect(label.textContent).toBe("3s");
    expect(label.firstChild).toBe(text);
    expect(childListChanges).toEqual([]);
  });
});
