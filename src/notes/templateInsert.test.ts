import { describe, expect, it } from "vitest";

import { spaced } from "./templateInsert";

const cornell = { text: "## Notes\n- \n\n## Summary\n", cursor: 11 };

describe("spaced", () => {
  it("writes the template as it is between blank lines, and keeps its cursor", () => {
    expect(spaced(cornell, "", "")).toEqual({ text: "## Notes\n- \n\n## Summary", cursor: 11 });
    expect(spaced(cornell, null, null)).toEqual({ text: "## Notes\n- \n\n## Summary", cursor: 11 });
  });

  it("stands apart from a written line above, moving the cursor with it", () => {
    expect(spaced(cornell, "Already started.", null)).toEqual({ text: "\n## Notes\n- \n\n## Summary", cursor: 12 });
  });

  it("stands apart from a written line below", () => {
    expect(spaced(cornell, "", "Still here.").text).toBe("## Notes\n- \n\n## Summary\n");
  });

  it("keeps a cursor at the end within the trimmed text", () => {
    expect(spaced({ text: "## Aim\n\n", cursor: 8 }, null, null)).toEqual({ text: "## Aim", cursor: 6 });
  });
});
