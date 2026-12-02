import { describe, expect, it } from "vite-plus/test";

import { docsPageCount } from "./DocsPageCounter";

const page = { stride: 1066, pagesTop: 10, clientHeight: 900 };

describe("docsPageCount", () => {
  it("counts a short thread as one page", () => {
    expect(docsPageCount({ ...page, scrollTop: 0, scrollHeight: 900 })).toEqual({
      current: 1,
      total: 1,
    });
  });

  it("reads the page a third of the way down the viewport", () => {
    const scrollHeight = 5 * 1066;
    expect(docsPageCount({ ...page, scrollTop: 0, scrollHeight })).toEqual({
      current: 1,
      total: 5,
    });
    expect(docsPageCount({ ...page, scrollTop: 1066 - 200, scrollHeight }).current).toBe(2);
    expect(docsPageCount({ ...page, scrollTop: 2 * 1066 + 100, scrollHeight }).current).toBe(3);
  });

  it("never passes the last page", () => {
    expect(docsPageCount({ ...page, scrollTop: 4000, scrollHeight: 4200 })).toEqual({
      current: 4,
      total: 4,
    });
  });
});
