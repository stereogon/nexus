/**
 * An item's tags as capsules, with a field to add one (2026-12-18, as the canvas's Details
 * sheet draws them).
 *
 * This replaced one text field holding "exam, consensus", which the user found took only a
 * single tag. The field's text was rebuilt from the parsed list on every keystroke, so the
 * comma just typed was trimmed away before the next tag could follow it; and Enter, the
 * natural way to finish a tag, submitted the form and closed the panel. Here what is being
 * typed is kept apart from the tags already made, so neither can eat the other.
 *
 * Enter or a comma makes the typed words a tag; so does leaving the field, so a tag typed
 * and not yet finished is not lost to a Save click. Backspace in an empty field takes the
 * last tag back. Enter in an empty field still saves, as Enter does in every other field.
 */
import { useId, useState, type KeyboardEvent } from "react";

/** The tags a stretch of typing makes: split on commas, trimmed, blank ones dropped. */
export function tagsIn(text: string): string[] {
  return text
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
}

export function TagField({
  tags,
  onChange,
}: {
  readonly tags: readonly string[];
  readonly onChange: (tags: readonly string[]) => void;
}) {
  const id = useId();
  const [typing, setTyping] = useState("");

  /** Adds each new tag once, in order; one already there is not added twice. */
  const add = (made: readonly string[]) => {
    const fresh = made.filter((tag, index) => !tags.includes(tag) && made.indexOf(tag) === index);

    if (fresh.length > 0) {
      onChange([...tags, ...fresh]);
    }
  };

  const finish = () => {
    add(tagsIn(typing));
    setTyping("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if ((event.key === "Enter" || event.key === ",") && typing.trim() !== "") {
      // The form's own Enter would save and close the panel mid-tag.
      event.preventDefault();
      finish();
    } else if (event.key === "Backspace" && typing === "" && tags.length > 0) {
      event.preventDefault();
      onChange(tags.slice(0, -1));
    }
  };

  return (
    <label className="field wide" htmlFor={id}>
      {/* The entry's name is this word alone: the label also holds the capsules' words. */}
      <span id={`${id}-name`}>Tags</span>
      <span className="tag-list">
        {tags.map((tag) => (
          <span className="tag-capsule" key={tag}>
            {tag}
            <button
              aria-label={`Remove the tag ${tag}`}
              className="tag-remove"
              onClick={() => {
                onChange(tags.filter((kept) => kept !== tag));
              }}
              type="button"
            >
              ×
            </button>
          </span>
        ))}
        <input
          aria-labelledby={`${id}-name`}
          className="tag-entry"
          id={id}
          onBlur={finish}
          onChange={(event) => {
            // A comma inside pasted text finishes every tag before it.
            const parts = event.target.value.split(",");
            const rest = parts.pop() ?? "";

            if (parts.length > 0) {
              add(tagsIn(parts.join(",")));
            }
            // After a comma, the space before the next word is not part of it.
            setTyping(parts.length > 0 ? rest.trimStart() : rest);
          }}
          onKeyDown={onKeyDown}
          placeholder={tags.length === 0 ? "Add a tag" : "Add"}
          type="text"
          value={typing}
        />
      </span>
    </label>
  );
}
