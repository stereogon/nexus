/**
 * Choosing a note template (2026-12-29), from the canvas "Nexus — Note templates", board 2.
 *
 * Shelves down the left — all, each kind, then the person's own — the templates on the shelf,
 * and the chosen one filled in as the note would begin. Two uses: making a new note (from the
 * + menu or ⌥⌘N), which asks for its name; and starting empty notes already open, which does
 * not. ↑ and ↓ move through the list from the find field, Enter uses the chosen template, and
 * Escape or a click outside closes the window, as ⌘P's does.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { ownTemplates, showTemplates } from "../ipc/templates";
import { asCommandError, type CommandError } from "../ipc/vault";
import type { Template } from "../templates/catalogue";
import { everyTemplate, listed, SHELVES, shelfCounts, type Shelf } from "../templates/pickerList";
import { fillTemplate, noteDate, type FillIns } from "../templates/templateFill";
import { Failure } from "./Failure";
import { TemplatePreview } from "./TemplatePreview";

/** The name a new note gets if none is typed: the day for a journal, else the template's. */
export function nameFor(template: Template, today: Date): string {
  switch (template.id) {
    case "daily-journal":
      return noteDate(today);
    case "weekly-review":
      return `Week of ${noteDate(today)}`;
    default:
      return template.name;
  }
}

export function TemplatePicker({
  label,
  naming,
  fillIns,
  onChoose,
  onClose,
}: {
  readonly label: string;
  /** Where a new note goes, for a new one; `null` when starting notes already open. */
  readonly naming: { readonly place: string } | null;
  readonly fillIns: (name: string) => FillIns;
  readonly onChoose: (template: Template, name: string) => void;
  readonly onClose: () => void;
}) {
  const [own, setOwn] = useState<readonly Template[]>([]);
  const [failure, setFailure] = useState<CommandError | null>(null);
  const [shelf, setShelf] = useState<Shelf>("All");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [name, setName] = useState("");
  const field = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let current = true;
    ownTemplates().then(
      (found) => {
        if (current) {
          setOwn(found);
        }
      },
      (thrown: unknown) => {
        if (current) {
          setFailure(asCommandError(thrown));
        }
      },
    );

    return () => {
      current = false;
    };
  }, []);

  // Into the find field on opening, and back where focus was on closing.
  useEffect(() => {
    const came = document.activeElement;
    field.current?.focus();

    return () => {
      if (came instanceof HTMLElement && came.isConnected) {
        came.focus();
      }
    };
  }, []);

  const all = useMemo(() => everyTemplate(own), [own]);
  const counts = useMemo(() => shelfCounts(all), [all]);
  const shown = useMemo(() => listed(all, shelf, query), [all, shelf, query]);
  const chosen = shown[Math.min(active, shown.length - 1)];
  const today = fillIns("").today;
  const named = chosen === undefined ? "" : name.trim() || nameFor(chosen, today);
  const preview = chosen === undefined ? "" : fillTemplate(chosen.body, fillIns(named)).text;

  useEffect(() => {
    setActive(0);
  }, [shelf, query]);

  const choose = () => {
    if (chosen !== undefined) {
      onChoose(chosen, named);
    }
  };
  const keys = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const by = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => Math.max(0, Math.min(shown.length - 1, current + by)));
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
  };

  return (
    <div
      className="search-scrim"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div aria-label={label} aria-modal="true" className="search-window template-picker" role="dialog">
        <header className="template-head">
          <h2>{label}</h2>
          <input
            aria-activedescendant={chosen === undefined ? undefined : `template-${chosen.id}`}
            aria-controls="template-list"
            aria-label="Find a template"
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            onKeyDown={keys}
            placeholder="Find a template"
            ref={field}
            role="combobox"
            aria-expanded="true"
            value={query}
          />
        </header>

        {failure !== null && <Failure error={failure} />}

        <div className="template-body">
          <nav aria-label="Kinds" className="template-shelves">
            {SHELVES.map((each) => (
              <button
                aria-pressed={each === shelf}
                className="template-shelf"
                key={each}
                onClick={() => {
                  setShelf(each);
                }}
                type="button"
              >
                {each}
                <span className="template-count">{counts.get(each) ?? 0}</span>
              </button>
            ))}
            <button className="quiet template-finder" onClick={() => void showTemplates().catch((thrown: unknown) => {
              setFailure(asCommandError(thrown));
            })} type="button">
              Show templates in Finder
            </button>
          </nav>

          <ul aria-label="Templates" className="template-list" id="template-list" role="listbox">
            {shown.map((template, index) => (
              <li
                aria-selected={template === chosen}
                className="template-option"
                id={`template-${template.id}`}
                key={template.id}
                onClick={() => {
                  setActive(index);
                }}
                onDoubleClick={() => {
                  onChoose(template, name.trim() || nameFor(template, today));
                }}
                role="option"
              >
                <span className="template-name">{template.name}</span>
                <span className="template-description">{template.description || "One of yours"}</span>
              </li>
            ))}
            {shown.length === 0 && (
              <li className="template-empty">
                {shelf === "Yours" && query === ""
                  ? "None of yours yet. Save any note as a template from its menu."
                  : "No template matches."}
              </li>
            )}
          </ul>

          <section aria-label="Preview" className="template-preview">
            <TemplatePreview text={preview} />
          </section>
        </div>

        <footer className="template-foot">
          {naming !== null && (
            <label className="template-naming">
              Name
              <input
                onChange={(event) => {
                  setName(event.target.value);
                }}
                onKeyDown={keys}
                placeholder={chosen === undefined ? "" : nameFor(chosen, today)}
                value={name}
              />
              <span className="template-place">in {naming.place}</span>
            </label>
          )}
          <span aria-hidden="true" className="template-keys">↑↓ to choose · ↩ to use</span>
          <button disabled={chosen === undefined} onClick={choose} type="button">
            {naming === null ? "Use template" : "Make note"}
          </button>
        </footer>
      </div>
    </div>
  );
}
