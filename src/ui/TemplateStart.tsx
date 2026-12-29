/**
 * Templates offered in empty notes (2026-12-29), from the canvas "Nexus — Note templates",
 * board 3.
 *
 * While the notes are empty, three templates that suit what is open are offered under the
 * heading, with "All templates…" for the picker; the moment anything is typed they go. A note
 * just made from the picker starts from its template here (`startingNotes.ts`). Either
 * way the template goes in through the editor as one edit, so ⌘Z takes it out again.
 */
import { useEffect, useRef, useState, type RefObject } from "react";

import { suggestedTemplates, type NotesBeside, type Template } from "../templates/catalogue";
import { startUsed, waitingStart } from "../templates/startingNotes";
import { fillTemplate, type FillIns } from "../templates/templateFill";
import type { NotesHandle } from "./NotesEditor";
import { TemplatePicker } from "./TemplatePicker";
import { useBelowPlaceholder } from "./useBelowPlaceholder";

export function TemplateStart({
  editor,
  directory,
  generation,
  empty,
  beside,
  fillIns,
}: {
  readonly editor: RefObject<NotesHandle | null>;
  readonly directory: string;
  /** Which load of the notes is on screen, so a template waits for the editor holding it. */
  readonly generation: number;
  readonly empty: boolean;
  readonly beside: NotesBeside;
  readonly fillIns: () => FillIns;
}) {
  const [picking, setPicking] = useState(false);
  const offer = useRef<HTMLElement | null>(null);
  const place = useBelowPlaceholder(offer, empty);

  // A note made from the picker: its template is waiting for these notes to be on screen.
  // Safe to run twice, as StrictMode does: `startFrom` writes only into empty notes.
  useEffect(() => {
    const waiting = waitingStart(directory);

    if (waiting !== null) {
      editor.current?.startFrom(waiting);
    }
  }, [directory, generation, editor]);

  useEffect(() => {
    if (!empty) {
      startUsed(directory);
    }
  }, [directory, empty]);

  const use = (template: Template) => {
    setPicking(false);
    editor.current?.startFrom(fillTemplate(template.body, fillIns()));
  };

  if (!empty && !picking) {
    return null;
  }

  return (
    <>
      {empty && (
        <aside
          aria-label="Start from a template"
          className="template-start"
          ref={offer}
          // Unseen until placed, so it never shows for a frame on top of the placeholder.
          style={place ?? { visibility: "hidden" }}
        >
          <p>Or start from a template</p>
          {suggestedTemplates(beside).map((template) => (
            <button
              className="template-suggestion"
              key={template.id}
              onClick={() => {
                use(template);
              }}
              type="button"
            >
              {template.name}
            </button>
          ))}
          <button
            className="quiet"
            onClick={() => {
              setPicking(true);
            }}
            type="button"
          >
            All templates…
          </button>
        </aside>
      )}
      {picking && (
        <TemplatePicker
          fillIns={() => fillIns()}
          label="Start these notes from a template"
          naming={null}
          onChoose={use}
          onClose={() => {
            setPicking(false);
          }}
        />
      )}
    </>
  );
}
