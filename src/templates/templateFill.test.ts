import { describe, expect, it } from "vitest";

import { asTemplate, fillTemplate, noteDate } from "./templateFill";

const FILL_INS = {
  title: "Consensus and Raft",
  today: new Date(2026, 11, 29),
  document: "Lecture 7",
  folder: "Week 3",
};

describe("fillTemplate", () => {
  it("fills every blank it knows", () => {
    const filled = fillTemplate("{{title}} · {{date}} · {{document}} · {{folder}}", FILL_INS);

    expect(filled.text).toBe("Consensus and Raft · 29 Dec 2026 · Lecture 7 · Week 3");
  });

  it("removes the cursor and starts typing where it was", () => {
    const filled = fillTemplate("## Notes\n- {{cursor}}\n\n## Summary\n", FILL_INS);

    expect(filled.text).toBe("## Notes\n- \n\n## Summary\n");
    expect(filled.text.slice(filled.cursor)).toBe("\n\n## Summary\n");
  });

  it("counts the cursor after what came before it is filled in", () => {
    const filled = fillTemplate("{{title}}: {{cursor}}", FILL_INS);

    expect(filled.cursor).toBe("Consensus and Raft: ".length);
  });

  it("counts as the editor does, in UTF-16, past characters outside the basic plane", () => {
    const filled = fillTemplate("📚 {{cursor}}", FILL_INS);

    expect(filled.cursor).toBe(3);
  });

  it("puts typing at the end when the template does not say", () => {
    const filled = fillTemplate("## Notes\n", FILL_INS);

    expect(filled.cursor).toBe(filled.text.length);
  });

  it("uses only the first cursor and removes the rest", () => {
    const filled = fillTemplate("a{{cursor}}b{{cursor}}c", FILL_INS);

    expect(filled).toEqual({ text: "abc", cursor: 1 });
  });

  it("leaves a name it does not know exactly as written", () => {
    expect(fillTemplate("{{author}} and {{ title }}", FILL_INS).text).toBe("{{author}} and {{ title }}");
  });

  it("does not fill in what a fill-in brought with it", () => {
    const filled = fillTemplate("{{title}}", { ...FILL_INS, title: "About {{date}}" });

    expect(filled.text).toBe("About {{date}}");
  });
});

describe("asTemplate", () => {
  it("makes today's date a blank again", () => {
    const today = new Date(2026, 11, 29);

    expect(asTemplate(`Met on ${noteDate(today)}.\n| ${noteDate(today)} | |`, today)).toBe(
      "Met on {{date}}.\n| {{date}} | |",
    );
  });

  it("leaves out what belongs to the note's own item: citations, page links, its pictures", () => {
    const text = [
      "## Notes",
      '> 📌 **[Page 3](cite://a1b2)**: *"Raft elects a leader"*',
      "[Week 3 summary](page://p9)",
      "![](assets/figure-1.png)",
      "![diagram](https://example.org/x.png)",
      "- kept",
    ].join("\n");

    expect(asTemplate(text, new Date(2026, 11, 29))).toBe(
      "## Notes\n![diagram](https://example.org/x.png)\n- kept",
    );
  });

  it("leaves other dates alone", () => {
    expect(asTemplate("Due 30 Dec 2026", new Date(2026, 11, 29))).toBe("Due 30 Dec 2026");
  });
});
