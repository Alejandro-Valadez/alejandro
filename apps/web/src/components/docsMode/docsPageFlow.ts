/**
 * Docs page breaks that never split text: a block that would cross a page edge starts the next
 * page, a prompt low on a page opens the next one, and a heading stays with its next block.
 */

export interface DocsPageGeometry {
  readonly pageHeight: number;
  readonly gap: number;
  /** Blank space kept at the top of every page after the first. */
  readonly marginTop: number;
  /** Blank space kept at the bottom of every page. */
  readonly marginBottom: number;
}

export const DOCS_PAGE_MARGIN = 56;
/** A prompt starting below this share of a page's text area opens the next page instead. */
export const DOCS_TURN_START_LIMIT = 0.75;

/**
 * How far to move a block down, in pixels, so it does not cross a page edge. `top` and `height`
 * are the block's natural position in scroll-content pixels, before any move of its own.
 */
export function docsPagePush(
  top: number,
  height: number,
  geometry: DocsPageGeometry,
  options: { readonly startsTurn?: boolean } = {},
): number {
  const { pageHeight, gap, marginTop, marginBottom } = geometry;
  const stride = pageHeight + gap;
  const page = Math.max(0, Math.floor((top - gap) / stride));
  const pageTop = gap + page * stride;
  const textTop = page === 0 ? pageTop : pageTop + marginTop;
  const textEnd = pageTop + pageHeight - marginBottom;
  const nextTextTop = pageTop + stride + marginTop;
  const textHeight = pageHeight - marginTop - marginBottom;

  // Starting in the bottom margin or the gap: begin the next page.
  if (top >= textEnd) return nextTextTop - top;
  // Starting in this page's top margin: begin at its text area.
  if (top < textTop) return textTop - top;
  if (height > textHeight) return 0;
  if (top + height > textEnd) return nextTextTop - top;
  if (options.startsTurn && top > textTop + (textEnd - textTop) * DOCS_TURN_START_LIMIT) {
    return nextTextTop - top;
  }
  return 0;
}

const FALLBACK_PAGE_HEIGHT = 1056;
const FALLBACK_PAGE_GAP = 10;
const SPLITTABLE_BLOCKS = new Set(["UL", "OL", "BLOCKQUOTE"]);
const HEADING = /^H[1-6]$/;

type PushProperty = "padding-top" | "margin-top";

interface FlowUnit {
  readonly element: HTMLElement;
  readonly property: PushProperty;
  /** The unit ends at this element's bottom (a heading reaches to the block after it). */
  readonly end: Element;
  readonly startsTurn: boolean;
}

function cssPx(style: CSSStyleDeclaration, name: string, fallback: number) {
  const value = Number.parseFloat(style.getPropertyValue(name));
  return Number.isFinite(value) ? value : fallback;
}

function appliedPush(element: HTMLElement): number {
  return Number(element.dataset.docsPagePush ?? 0);
}

export function clearDocsPagePush(element: HTMLElement): void {
  const property = element.dataset.docsPageProperty as PushProperty | undefined;
  if (property) {
    const inline = element.dataset.docsPageInline ?? "";
    if (inline) element.style.setProperty(property, inline);
    else element.style.removeProperty(property);
  }
  delete element.dataset.docsPageInline;
  delete element.dataset.docsPagePush;
  delete element.dataset.docsPageBase;
  delete element.dataset.docsPageProperty;
  delete element.dataset.docsPageOwner;
}

function setPush(element: HTMLElement, property: PushProperty, cssPixels: number): void {
  if (element.dataset.docsPageBase === undefined) {
    // The base is whatever the page already gives the element, inline style included.
    element.dataset.docsPageInline = element.style.getPropertyValue(property);
    const base = Number.parseFloat(getComputedStyle(element).getPropertyValue(property)) || 0;
    element.dataset.docsPageBase = String(base);
    element.dataset.docsPageProperty = property;
  }
  const base = Number(element.dataset.docsPageBase);
  element.style.setProperty(property, `${Math.max(0, base + cssPixels)}px`);
}

/** The blocks a reply can break between: its top-level Markdown blocks, list items in long lists. */
function replyBlocks(markdown: Element, textHeight: number): Element[] {
  const blocks: Element[] = [];
  for (const child of markdown.children) {
    if (SPLITTABLE_BLOCKS.has(child.tagName) && child.getBoundingClientRect().height > textHeight) {
      blocks.push(...child.children);
    } else {
      blocks.push(child);
    }
  }
  return blocks;
}

function rowUnits(row: HTMLElement, textHeight: number): FlowUnit[] {
  const role = row.dataset.messageRole;
  const markdown = role === "assistant" ? row.querySelector(".chat-markdown") : null;
  const blocks = markdown ? replyBlocks(markdown, textHeight) : [];
  const endOf = (index: number) => {
    const block = blocks[index]!;
    return HEADING.test(block.tagName) && blocks[index + 1] ? blocks[index + 1]! : block;
  };
  // The row moves with its first block, so a reply's author line never sits alone at a page end.
  const units: FlowUnit[] = [
    {
      element: row,
      property: "padding-top",
      end: blocks.length > 0 ? endOf(0) : row,
      startsTurn: role === "user",
    },
  ];
  for (let index = 1; index < blocks.length; index += 1) {
    const block = blocks[index];
    if (!(block instanceof HTMLElement)) continue;
    units.push({ element: block, property: "margin-top", end: endOf(index), startsTurn: false });
  }
  return units;
}

/**
 * One layout pass over the rendered rows, top to bottom. Each unit is measured where it sits
 * without its own push, so a pass over an unchanged page writes nothing and the observers settle.
 * Returns whether anything moved.
 */
export function flowDocsPages(scroller: HTMLElement): boolean {
  const style = getComputedStyle(scroller);
  const geometry: DocsPageGeometry = {
    pageHeight: cssPx(style, "--docs-page-height", FALLBACK_PAGE_HEIGHT),
    gap: cssPx(style, "--docs-page-gap", FALLBACK_PAGE_GAP),
    marginTop: DOCS_PAGE_MARGIN,
    marginBottom: DOCS_PAGE_MARGIN,
  };
  const textHeight = geometry.pageHeight - geometry.marginTop - geometry.marginBottom;
  const origin = scroller.getBoundingClientRect().top + scroller.clientTop - scroller.scrollTop;
  const zoom = cssPx(getComputedStyle(document.documentElement), "--docs-zoom", 1) || 1;

  const rows = [...scroller.querySelectorAll<HTMLElement>("[data-timeline-row-id]")]
    .map((row) => ({ row, top: row.getBoundingClientRect().top }))
    .toSorted((a, b) => a.top - b.top)
    .map(({ row }) => row);

  let moved = false;
  for (const row of rows) {
    // LegendList recycles row containers; a push recorded for another row must not carry over.
    const owner = row.dataset.timelineRowId ?? "";
    if (row.dataset.docsPageOwner !== undefined && row.dataset.docsPageOwner !== owner) {
      clearDocsPagePush(row);
    }
    for (const unit of rowUnits(row, textHeight)) {
      const applied = appliedPush(unit.element);
      const rect = unit.element.getBoundingClientRect();
      // Padding moves the content but not the box; a margin moves the box itself.
      const naturalTop = rect.top - origin - (unit.property === "margin-top" ? applied : 0);
      const naturalBottom = unit.end.getBoundingClientRect().bottom - origin - applied;
      const wanted = docsPagePush(naturalTop, naturalBottom - naturalTop, geometry, {
        startsTurn: unit.startsTurn,
      });
      if (Math.abs(wanted - applied) < 1) continue;
      moved = true;
      if (wanted < 1) {
        clearDocsPagePush(unit.element);
        continue;
      }
      // The lane is scaled by the View zoom, so a CSS pixel of push moves `zoom` screen pixels.
      setPush(unit.element, unit.property, wanted / zoom);
      if (unit.property === "margin-top") {
        // A margin can collapse with the block above; measure and make up the difference once.
        const shift = unit.element.getBoundingClientRect().top - origin - naturalTop;
        if (Math.abs(shift - wanted) >= 1) {
          setPush(unit.element, unit.property, (2 * wanted - shift) / zoom);
        }
      }
      unit.element.dataset.docsPagePush = String(wanted);
      if (unit.element === row) row.dataset.docsPageOwner = owner;
    }
  }
  return moved;
}
