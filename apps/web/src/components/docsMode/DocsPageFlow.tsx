import { observeResize } from "~/lib/observeResize";

import { clearDocsPagePush, flowDocsPages } from "./docsPageBreaks";

/** Passes that move something, within one second, before the flow pauses to let layout settle. */
const MAX_MOVING_PASSES = 24;

/**
 * Keeps Docs page breaks between blocks (docsPageBreaks.ts). It sits in the timeline's wrapper and
 * re-runs once per frame after rows mount, resize, or move, so a remounted list needs no wiring.
 */
export function DocsPageFlow() {
  const attach = (marker: HTMLDivElement | null) => {
    const host = marker?.parentElement;
    if (!marker || !host) return;
    let frame = 0;
    let movingPasses = 0;
    let windowStart = 0;

    const run = () => {
      frame = 0;
      const scroller = host.querySelector<HTMLElement>(".messages-timeline-scroll");
      if (!scroller) return;
      const now = performance.now();
      if (now - windowStart > 1000) {
        windowStart = now;
        movingPasses = 0;
      }
      // A guard against two layouts disagreeing forever; the next change resumes the flow.
      if (movingPasses >= MAX_MOVING_PASSES) return;
      if (flowDocsPages(scroller)) movingPasses += 1;
    };
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(run);
    };

    const mutations = new MutationObserver((records) => {
      // The page counter restyles itself on every scroll; that never changes the layout.
      if (
        records.every((record) => (record.target as Element).closest?.("[data-docs-page-counter]"))
      ) {
        return;
      }
      schedule();
    });
    mutations.observe(host, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["style", "class", "open"],
    });
    const stopResizes = observeResize(host, schedule);
    window.addEventListener("resize", schedule);
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      stopResizes();
      window.removeEventListener("resize", schedule);
      for (const element of host.querySelectorAll<HTMLElement>("[data-docs-page-push]")) {
        clearDocsPagePush(element);
      }
    };
  };

  return <div ref={attach} hidden data-docs-page-flow />;
}
