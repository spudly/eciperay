import type {RecipeProvenance} from '@eciperay/types';
import type {ImportReviewProvenanceOption} from '@spudly/ui';

/**
 * Import-review provenance (#609): the shared mapping between the
 * @spudly/ui ImportReviewPage's provenance type selection and the
 * stored `RecipeProvenance` record the provenance endpoint persists.
 * The DS owns the rendering (type select plus the free-text value
 * field it reveals for types that require one); this host-side
 * module owns the type list and the mapping, so the web and app
 * import-review hosts share one implementation.
 *
 * Stephen's settled #609 decisions: provenance requires a type plus
 * a validated value, and a cookbook is identified by a FREE-TEXT
 * value the user types (the cookbook's name) — no cookbook lookup.
 * The stored sources follow the server's validation in
 * lib/recipeProvenance.ts: a website value must be a valid http(s)
 * URL, cookbook/other values are trimmed free text.
 */
export const IMPORT_REVIEW_PROVENANCE_OPTIONS: ImportReviewProvenanceOption[] =
  [
    {
      id: 'cookbook',
      label: 'Cookbook',
      requiresValue: true,
      valueLabel: 'Cookbook name',
    },
    {
      id: 'website',
      label: 'Website',
      requiresValue: true,
      valueLabel: 'Source URL',
    },
    {id: 'other', label: 'Other', requiresValue: true, valueLabel: 'Source'},
  ];

const SOURCE_BY_TYPE_ID: Record<string, RecipeProvenance['source']> = {
  cookbook: 'import_cookbook_photo',
  website: 'import_url',
  other: 'other',
};

const TYPE_ID_BY_SOURCE: Partial<Record<RecipeProvenance['source'], string>> =
  {
    import_cookbook_photo: 'cookbook',
    import_url: 'website',
    other: 'other',
  };

export type ImportReviewProvenanceSelection = {
  typeId: string | undefined;
  value: string;
};

/**
 * The review form's initial selection, derived from the recipe's
 * stored provenance: a mappable stored source pre-selects its type,
 * with the stored detail (falling back to the recipe's source URL
 * for website imports) as the value. Any other stored source starts
 * unselected, but needs no declaration either: the creation path
 * already determined it (see isServerDerivedProvenance). Only a
 * missing record starts unselected AND requires a declaration
 * before the import can be confirmed.
 */
export const initialImportReviewProvenance = (
  provenance: RecipeProvenance | null | undefined,
  sourceUrl?: string | null,
): ImportReviewProvenanceSelection => {
  if (!provenance) {
    return {typeId: undefined, value: ''};
  }
  const typeId = TYPE_ID_BY_SOURCE[provenance.source];
  if (!typeId) {
    return {typeId: undefined, value: ''};
  }
  const value =
    provenance.detail ??
    (provenance.source === 'import_url' ? (sourceUrl ?? '') : '');
  return {typeId, value};
};

const isValidHttpUrl = (value: string): boolean => {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  return parsed.protocol === 'http:' || parsed.protocol === 'https:';
};

/**
 * Validate a selection and resolve it to the provenance record to
 * persist. Returns the record, or an error message naming what is
 * missing/invalid — the hosts surface it through the page's error
 * prop and do not confirm the import until it resolves.
 */
export const resolveImportReviewProvenance = (
  selection: ImportReviewProvenanceSelection,
): {provenance: RecipeProvenance} | {error: string} => {
  const source = selection.typeId
    ? SOURCE_BY_TYPE_ID[selection.typeId]
    : undefined;
  if (!source) {
    return {error: 'Choose where this recipe came from before saving.'};
  }
  const detail = selection.value.trim();
  if (!detail) {
    return {
      error:
        source === 'import_url'
          ? 'Enter the website this recipe came from before saving.'
          : source === 'import_cookbook_photo'
            ? 'Enter the cookbook this recipe came from before saving.'
            : 'Describe where this recipe came from before saving.',
    };
  }
  if (source === 'import_url' && !isValidHttpUrl(detail)) {
    return {error: 'The website source must be a valid http(s) URL.'};
  }
  return {provenance: {source, detail}};
};

/**
 * Whether the stored provenance was fully determined by the creation
 * path itself (text/bulk import, AI generation, an original recipe):
 * the source is not one the review form can declare, and it is
 * already truthful, so confirming the import must neither demand a
 * cookbook/website/other declaration nor overwrite the record with
 * one. (Caught by the live e2e text-import flow on PR #764: the
 * review confirm blocked a pasted-text import whose stored source is
 * `import_text`.)
 */
export const isServerDerivedProvenance = (
  provenance: RecipeProvenance | null | undefined,
): boolean => {
  if (!provenance) {
    return false;
  }
  return !TYPE_ID_BY_SOURCE[provenance.source];
};

/** Whether a resolved record differs from the stored one (no save needed when it does not). */
export const isSameProvenance = (
  a: RecipeProvenance,
  b: RecipeProvenance | null | undefined,
): boolean => {
  if (!b) {
    return false;
  }
  return a.source === b.source && a.detail === b.detail;
};
