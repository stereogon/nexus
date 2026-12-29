import { describe, expect, it } from "vitest";

import { BUILT_IN_TEMPLATES, TEMPLATE_KINDS, suggestedTemplates, type NotesBeside } from "./catalogue";

const FILES = import.meta.glob<string>("./built-in/*.md", { query: "?raw", import: "default", eager: true });

describe("the built-in templates", () => {
  it("are the twelve designed, with unique ids", () => {
    const ids = BUILT_IN_TEMPLATES.map((template) => template.id);

    expect(ids).toHaveLength(12);
    expect(new Set(ids).size).toBe(12);
  });

  it("have a file each, and no file is left without a template", () => {
    const files = Object.keys(FILES).map((path) => path.replace("./built-in/", "").replace(".md", ""));

    expect(files.sort()).toEqual(BUILT_IN_TEMPLATES.map((template) => template.id).sort());
  });

  it("each say where typing starts, and use no blank Nexus does not fill", () => {
    for (const template of BUILT_IN_TEMPLATES) {
      expect(template.body, template.id).toContain("{{cursor}}");
      for (const [blank] of template.body.matchAll(/\{\{[^}]*\}\}/g)) {
        expect(["{{cursor}}", "{{date}}", "{{title}}", "{{document}}", "{{folder}}"], template.id).toContain(blank);
      }
    }
  });

  it("do not repeat the title or the date the notes pane already draws above them", () => {
    for (const template of BUILT_IN_TEMPLATES) {
      expect(template.body.startsWith("# "), template.id).toBe(false);
      expect(template.body.split("\n")[0], template.id).not.toContain("{{date}}");
    }
  });

  it("each belong to a kind the picker shows, and every kind has one", () => {
    const kinds = new Set(BUILT_IN_TEMPLATES.map((template) => template.kind));

    expect([...kinds].sort()).toEqual([...TEMPLATE_KINDS].sort());
  });
});

describe("suggestedTemplates", () => {
  it.each<NotesBeside>(["slides", "pdf", "word", "nothing"])("offers three real templates beside %s", (beside) => {
    expect(suggestedTemplates(beside)).toHaveLength(3);
  });

  it("offers the study set first beside slides", () => {
    expect(suggestedTemplates("slides")[0]?.id).toBe("lecture-notes");
  });
});
