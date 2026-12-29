/**
 * What the template picker lists (2026-12-29): the built-in twelve and the person's own,
 * narrowed by the kind chosen on the left and by what is typed in its find field.
 */
import { BUILT_IN_TEMPLATES, TEMPLATE_KINDS, type Template, type TemplateKind } from "./catalogue";

/** The picker's left column: everything, one kind, or the person's own. */
export type Shelf = "All" | TemplateKind | "Yours";

export const SHELVES: readonly Shelf[] = ["All", ...TEMPLATE_KINDS, "Yours"];

/** Every template, built-in first in their order, then the person's own by name. */
export function everyTemplate(own: readonly Template[]): readonly Template[] {
  return [...BUILT_IN_TEMPLATES, ...own];
}

function onShelf(template: Template, shelf: Shelf): boolean {
  switch (shelf) {
    case "All":
      return true;
    case "Yours":
      return template.kind === null;
    default:
      return template.kind === shelf;
  }
}

/** The templates on `shelf` whose name or description holds every word of `query`. */
export function listed(all: readonly Template[], shelf: Shelf, query: string): readonly Template[] {
  const words = query.toLowerCase().split(/\s+/).filter((word) => word !== "");

  return all.filter((template) => {
    if (!onShelf(template, shelf)) {
      return false;
    }
    const said = `${template.name} ${template.description}`.toLowerCase();

    return words.every((word) => said.includes(word));
  });
}

/** How many templates each shelf holds, for the counts beside them. */
export function shelfCounts(all: readonly Template[]): ReadonlyMap<Shelf, number> {
  return new Map(SHELVES.map((shelf) => [shelf, listed(all, shelf, "").length]));
}
