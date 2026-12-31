import {
  folderOf,
  reviewSet,
  type ChangedFile,
  type Changes,
  type SupportKind,
  supportKinds,
} from "@porcelain/contracts";
import { matcher } from "@porcelain/contracts/rules";

export const orders = ["related", "folders"] as const;
export const shownFiles = ["all", "left"] as const;

const few = 3;

type Files = readonly ChangedFile[];

interface Named {
  readonly title: string;
  readonly summary: string;
}

export interface FilePart {
  readonly key: string;
  readonly kind:
    | "edited"
    | "first"
    | "rest"
    | "section"
    | "similar"
    | "others"
    | "supporting"
    | "reviewed";
  readonly named?: Named;
  readonly inside?: SupportKind | null;
  readonly divides?: boolean;
  readonly files: Files;
  readonly folds: boolean;
  readonly open: boolean;
  readonly drawn: Files;
}

export interface FileGroup extends Named {
  readonly key: string;
  readonly quick: boolean;
  readonly every: Files;
  readonly inReview: Files;
  readonly files: Files;
  readonly done: boolean;
  readonly parts: readonly FilePart[];
}

interface Section extends Named {
  readonly core: Files;
  readonly repeats: Files;
}

export interface Sorted extends Section {
  readonly key: string;
  readonly quick: boolean;
  readonly sections: readonly Section[];
  readonly evidence: readonly string[];
}

export type Order = (typeof orders)[number];
export type ShownFiles = (typeof shownFiles)[number];

const plain = { summary: "", quick: false, core: [], repeats: [], sections: [], evidence: [] };

export function sortedBy({ files, related }: Changes, order: Order): Sorted[] {
  if (order === "folders" || !related) {
    return [...Map.groupBy(files, ({ path }) => folderOf(path))].map(([folder, core]) => ({
      ...plain,
      key: folder,
      title: folder,
      core,
    }));
  }
  const fileAt = new Map(files.map((file) => [file.path, file]));
  const at = (paths: readonly string[]) => paths.flatMap((path) => fileAt.get(path) ?? []);
  return [
    ...related.groups.map(({ core, repeats, sections, ...group }, index) => {
      const named = new Set(sections.flatMap((section) => [...section.core, ...section.repeats]));
      const own = (paths: readonly string[]) => at(paths.filter((path) => !named.has(path)));
      return {
        ...group,
        key: `${index} ${group.title}`,
        core: own(core),
        repeats: own(repeats),
        sections: sections.map((section) => ({
          ...section,
          core: at(section.core),
          repeats: at(section.repeats),
        })),
      };
    }),
    { ...plain, key: "other", title: "", repeats: at(related.other) },
  ];
}

export const filesOf = ({ sections, ...group }: Sorted): Files =>
  [group, ...sections].flatMap(({ core, repeats }) => [...core, ...repeats]);

function kindsOf(files: Files) {
  const byKind = Map.groupBy(files, ({ supportKind }) => supportKind);
  return [...supportKinds, null].flatMap((kind) => {
    const some = byKind.get(kind);
    return some ? [{ kind, files: some }] : [];
  });
}

const filled = (parts: readonly FilePart[]) => parts.filter(({ files }) => files.length > 0);

const waits = ({ reviewed }: ChangedFile) => !reviewed;

export function groupProgress(sorted: readonly Sorted[]) {
  const sets = sorted.map(filesOf).filter(({ length }) => length > 0);
  return { total: sets.length, done: sets.filter((files) => reviewSet(files).left === 0).length };
}

export function arrange(
  sorted: readonly Sorted[],
  {
    shown,
    find,
    open,
    unfolded,
  }: {
    shown: ShownFiles;
    find: string;
    open: string | undefined;
    unfolded: ReadonlySet<string>;
  },
): FileGroup[] {
  const matches = matcher(find);
  const hasCode = sorted.some((group) => filesOf(group).some(({ supporting }) => !supporting));
  return sorted.flatMap((group) => {
    const { key, title, summary, quick, core, repeats, sections } = group;
    const every = filesOf(group);
    const { inReview, left } = reviewSet(every);
    const done = left === 0;
    const stays = (file: ChangedFile) =>
      matches(file.path) && (file.path === open || shown === "all" || (waits(file) && !done));
    const files = every.filter(stays);
    if (files.length === 0) return [];
    const part = (kind: FilePart["kind"], some: Files, folds: boolean, of = ""): FilePart => {
      const foldKey = `${key} ${kind}${of}`;
      const isOpen = !folds || find !== "" || unfolded.has(foldKey);
      const drawn = isOpen ? some : some.filter(({ path }) => path === open);
      return { key: foldKey, kind, files: some, folds, open: isOpen, drawn };
    };
    const backing = files.filter(({ supporting }) => supporting);
    const supportParts = (): FilePart[] => {
      const whole = part("supporting", backing, hasCode);
      const kinds = kindsOf(backing);
      if (!whole.folds || !whole.open || kinds.length < 2) return [whole];
      return [
        { ...whole, drawn: [] },
        ...kinds.map(({ kind, files: some }) => ({
          ...part("supporting", some, some.length > few, ` ${kind}`),
          inside: kind,
        })),
      ];
    };
    const toRead = (some: Files) => some.filter((file) => stays(file) && !file.supporting);
    const sectionParts = (section: Section, index: number) => {
      const [read, alike] = [toRead(section.core), toRead(section.repeats)];
      const all = [...read, ...alike];
      const named = { title: section.title, summary: section.summary };
      const of = ` ${index}`;
      const isRow = read.length === 0 || !all.some(waits);
      const folds = isRow || alike.length > few;
      return {
        reads: read.length > 0,
        parts: [
          { ...part("section", folds && !isRow ? read : all, isRow, of), named },
          part("similar", folds && !isRow ? alike : [], true, of),
        ],
      };
    };
    const partsLeft = (): FilePart[] => {
      const [first, others] = [toRead(core), toRead(repeats)];
      const named = sections.map(sectionParts);
      const partsThat = (reads: boolean) =>
        named.flatMap((section) => (section.reads === reads ? section.parts : []));
      const folds = others.length > few;
      const leads =
        first.length > 0 && (folds || filled(named.flatMap(({ parts }) => parts)).length > 0);
      const toOpen = filled([
        part(leads ? "first" : "rest", folds ? first : [...first, ...others], false),
        ...partsThat(true),
      ]);
      const rows = filled([
        ...partsThat(false),
        part(sections.length > 0 ? "others" : "similar", folds ? others : [], true),
        ...supportParts(),
      ]);
      const divides = toOpen.some(({ kind }) => kind === "section");
      return [
        ...toOpen,
        ...rows.map((row, index) => ({ ...row, divides: divides && index === 0 })),
      ];
    };
    const quickParts = (): FilePart[] => {
      const alike = (some: Files) => some.filter((file) => stays(file) && file.supporting);
      return filled([
        part(
          "edited",
          files.filter(({ supporting }) => !supporting),
          false,
        ),
        ...sections.map((section, index) => ({
          ...part("section", alike([...section.core, ...section.repeats]), true, ` ${index}`),
          named: { title: section.title, summary: section.summary },
        })),
        part("rest", alike([...core, ...repeats]), true),
      ]);
    };
    const isRead = !backing.some(waits);
    const parts = done
      ? filled([
          part("reviewed", isRead ? files : files.filter(({ supporting }) => !supporting), true),
          ...(isRead ? [] : supportParts()),
        ])
      : quick
        ? quickParts()
        : partsLeft();
    return { key, title, summary, quick, every, inReview, files, done, parts };
  });
}

export const drawn = (groups: readonly FileGroup[]) =>
  groups.flatMap(({ parts, quick, files }) => {
    const shown = parts.flatMap((part) => part.drawn);
    return quick && shown.length === 0 ? files.filter(waits).slice(0, 1) : shown;
  });

export function firstDrawn(changes: Changes, view: { order: Order; shown: ShownFiles }) {
  const nothing = { find: "", open: undefined, unfolded: new Set<string>() };
  return drawn(arrange(sortedBy(changes, view.order), { shown: view.shown, ...nothing }))[0];
}

export function nextToReview(files: Files, path: string, marked: Files = []) {
  const skipped = new Set(marked.map((file) => file.path));
  const at = files.findIndex((file) => file.path === path);
  return [...files.slice(at + 1), ...files.slice(0, Math.max(0, at))].find(
    (file) => waits(file) && !skipped.has(file.path),
  );
}
