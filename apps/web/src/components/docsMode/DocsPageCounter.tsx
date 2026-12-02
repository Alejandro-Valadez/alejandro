import { useGT } from "gt-react";
import { useState } from "react";

import "./docsPages.css";

const HIDE_DELAY_MS = 1000;
const FALLBACK_PAGE_HEIGHT = 1056;
const FALLBACK_PAGE_GAP = 10;

interface PageCount {
  readonly current: number;
  readonly total: number;
}

function cssPx(style: CSSStyleDeclaration, name: string, fallback: number) {
  const value = Number.parseFloat(style.getPropertyValue(name));
  return Number.isFinite(value) ? value : fallback;
}

/** The page a third of the way down the viewport is the one being read. */
export function docsPageCount(input: {
  readonly scrollTop: number;
  readonly scrollHeight: number;
  readonly clientHeight: number;
  readonly stride: number;
  readonly pagesTop: number;
}): PageCount {
  const { scrollTop, scrollHeight, clientHeight, stride, pagesTop } = input;
  const total = Math.max(1, Math.ceil((scrollHeight - pagesTop) / stride));
  const reading = Math.max(0, scrollTop + clientHeight / 3 - pagesTop);
  return { current: Math.min(total, Math.floor(reading / stride) + 1), total };
}

/**
 * Docs' "3 of 5" pill beside the scrollbar. It lives in the timeline's wrapper and hears the
 * list's scrolls through a capture listener, so a remounted list needs no re-wiring and an idle
 * page costs nothing.
 */
export function DocsPageCounter() {
  const gt = useGT();
  const [count, setCount] = useState<PageCount | null>(null);
  const [visible, setVisible] = useState(false);

  const attach = (pill: HTMLDivElement | null) => {
    const host = pill?.parentElement;
    if (!pill || !host) return;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    let stride = FALLBACK_PAGE_HEIGHT + FALLBACK_PAGE_GAP;
    let pagesTop = FALLBACK_PAGE_GAP;
    let scrollTopInHost = 0;
    let showing = false;

    const onScroll = (event: Event) => {
      const scroller = event.target;
      if (!(scroller instanceof HTMLElement)) return;
      if (!scroller.classList.contains("messages-timeline-scroll")) return;
      const { scrollTop, scrollHeight, clientHeight } = scroller;
      if (scrollHeight <= clientHeight) return;

      if (!showing) {
        // Layout reads happen once per scroll burst, not per event.
        const style = getComputedStyle(scroller);
        const pageHeight = cssPx(style, "--docs-page-height", FALLBACK_PAGE_HEIGHT);
        const gap = cssPx(style, "--docs-page-gap", FALLBACK_PAGE_GAP);
        stride = pageHeight + gap;
        pagesTop = gap;
        const hostRect = host.getBoundingClientRect();
        const scrollerRect = scroller.getBoundingClientRect();
        scrollTopInHost = scrollerRect.top - hostRect.top;
        const gutter = (scroller.offsetWidth - scroller.clientWidth) / 2;
        pill.style.right = `${hostRect.right - scrollerRect.right + gutter + 4}px`;
        showing = true;
        setVisible(true);
      }

      const { current, total } = docsPageCount({
        scrollTop,
        scrollHeight,
        clientHeight,
        stride,
        pagesTop,
      });
      setCount((previous) =>
        previous?.current === current && previous.total === total ? previous : { current, total },
      );

      // Rides beside the scrollbar thumb, as in Docs.
      const thumbHeight = (clientHeight * clientHeight) / scrollHeight;
      const thumbCenter = (scrollTop / scrollHeight) * clientHeight + thumbHeight / 2;
      pill.style.transform = `translateY(${Math.round(scrollTopInHost + thumbCenter)}px) translateY(-50%)`;

      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        showing = false;
        setVisible(false);
      }, HIDE_DELAY_MS);
    };

    host.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      clearTimeout(hideTimer);
      host.removeEventListener("scroll", onScroll, { capture: true });
    };
  };

  return (
    <div ref={attach} data-docs-page-counter={visible ? "visible" : "hidden"} aria-hidden="true">
      {count ? gt`${{ current: count.current }} of ${{ total: count.total }}` : null}
    </div>
  );
}
