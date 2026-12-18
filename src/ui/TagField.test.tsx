// @vitest-environment jsdom
/**
 * Tags as capsules (2026-12-18). Reported: only one tag could be added -- the comma was
 * trimmed away as it was typed -- and Enter, to finish a tag, saved and closed the panel.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TagField, tagsIn } from "./TagField";

afterEach(cleanup);

/** The field in a form, holding its tags as the editor does, with a spy on submitting. */
function Harness({ start, onSubmit }: { readonly start: readonly string[]; readonly onSubmit: () => void }) {
  const [tags, setTags] = useState<readonly string[]>(start);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <TagField onChange={setTags} tags={tags} />
      <output data-testid="tags">{tags.join("|")}</output>
    </form>
  );
}

function setUp(start: readonly string[] = []) {
  const onSubmit = vi.fn();

  render(<Harness onSubmit={onSubmit} start={start} />);

  const entry = screen.getByLabelText("Tags");

  if (!(entry instanceof HTMLInputElement)) {
    throw new Error("Tags is not a text field");
  }

  return { entry, onSubmit, tags: () => screen.getByTestId("tags").textContent };
}

/** Typing as a person does: the key, then the field's new text. */
function type(entry: HTMLInputElement, text: string) {
  for (const key of text) {
    const kept = fireEvent.keyDown(entry, { key });

    if (kept) {
      fireEvent.change(entry, { target: { value: entry.value + key } });
    }
  }
}

describe("TagField", () => {
  it("makes a tag of each comma-separated word typed, keeping the comma's effect", () => {
    const { entry, tags } = setUp();

    type(entry, "exam,consensus,");

    expect(tags()).toBe("exam|consensus");
    expect(entry.value).toBe("");
  });

  it("finishes a tag on Enter without submitting the form", () => {
    const { entry, onSubmit, tags } = setUp(["exam"]);

    type(entry, "raft");
    const submitted = fireEvent.keyDown(entry, { key: "Enter" });

    expect(submitted).toBe(false);
    expect(tags()).toBe("exam|raft");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("keeps a tag typed but not finished when the field is left", () => {
    const { entry, tags } = setUp();

    type(entry, "quorum");
    fireEvent.blur(entry);

    expect(tags()).toBe("quorum");
  });

  it("takes the last tag back on Backspace in an empty field, and adds none twice", () => {
    const { entry, tags } = setUp(["exam", "raft"]);

    fireEvent.keyDown(entry, { key: "Backspace" });
    expect(tags()).toBe("exam");

    type(entry, "exam,");
    expect(tags()).toBe("exam");
  });

  it("removes a tag with its own button", () => {
    const { tags } = setUp(["exam", "raft"]);

    fireEvent.click(screen.getByRole("button", { name: "Remove the tag exam" }));

    expect(tags()).toBe("raft");
  });

  it("splits pasted text into tags, keeping the unfinished end to go on typing", () => {
    const { entry, tags } = setUp();

    fireEvent.change(entry, { target: { value: "exam, consensus, ra" } });

    expect(tags()).toBe("exam|consensus");
    expect(entry.value).toBe("ra");
  });

  it("reads tags out of text: split on commas, trimmed, blanks dropped", () => {
    expect(tagsIn(" a , ,b,")).toEqual(["a", "b"]);
  });
});
