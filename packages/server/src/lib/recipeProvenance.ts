import type {
  RecipeInput,
  RecipeProvenance,
  RecipeVisibility,
  VersionCreatedVia,
} from '@eciperay/types';

export class RecipeProvenanceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RecipeProvenanceError';
  }
}

const SOURCE_BY_CREATED_VIA: Record<VersionCreatedVia, RecipeProvenance['source']> = {
  manual: 'original',
  tweak_manual: 'original',
  ai: 'ai_generated',
  tweak_ai: 'ai_generated',
  import_url: 'import_url',
  import_image: 'import_cookbook_photo',
  import_text: 'import_text',
  import_bulk: 'import_bulk',
  import_review: 'other',
};

export const deriveRecipeProvenance = (
  createdVia: VersionCreatedVia,
  input: Pick<RecipeInput, 'sourceUrl'>,
  explicitDetail?: string | null,
): RecipeProvenance => {
  const source = SOURCE_BY_CREATED_VIA[createdVia];
  // #1056 (Stephen's approved provenance decision, 2026-12-10): a text
  // import that carries a source URL records provenance exactly as a
  // URL import does — the source is the URL; the import method stays
  // visible via createdVia ('import_text'). Bare text imports keep the
  // import_text provenance below.
  if (source === 'import_url' || (source === 'import_text' && input.sourceUrl)) {
    const detail = input.sourceUrl ?? explicitDetail ?? null;
    if (!detail) {
      throw new RecipeProvenanceError(
        'A URL import must record its source URL as provenance detail',
      );
    }
    let parsed: URL;
    try {
      parsed = new URL(detail);
    } catch {
      throw new RecipeProvenanceError(
        'Provenance detail for a website source must be a valid URL',
      );
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new RecipeProvenanceError(
        'Provenance detail for a website source must be an http(s) URL',
      );
    }
    return {source: 'import_url', detail};
  }
  if (source === 'import_cookbook_photo' || source === 'other') {
    return {source, detail: explicitDetail?.trim() ? explicitDetail.trim() : null};
  }
  return {source, detail: null};
};

/**
 * Validate a caller-declared provenance record (#609 tranche 3 — the MCP
 * create/update paths, where the caller states where a recipe came from
 * instead of the server inferring it from the creation path).
 *
 * Stephen's settled #609 decision: only the source TYPE is required at
 * creation; the detail is optional metadata. A detail that IS supplied
 * is held to the same standard as the derived path above: a website
 * source's detail must be a valid http(s) URL, cookbook/other details
 * are trimmed free text, and every other source carries no detail. For
 * `import_url`, an omitted detail falls back to the recipe's sourceUrl,
 * mirroring `deriveRecipeProvenance`.
 */
export const resolveExplicitProvenance = (
  provenance: RecipeProvenance,
  input: Pick<RecipeInput, 'sourceUrl'>,
): RecipeProvenance => {
  // The captured source author (#900) is optional metadata like the
  // detail: trimmed when supplied, null when blank or absent.
  const author = provenance.author?.trim() ? provenance.author.trim() : null;
  if (provenance.source === 'import_url') {
    const detail = provenance.detail ?? input.sourceUrl ?? null;
    if (detail === null) {
      return {source: provenance.source, detail: null, author};
    }
    let parsed: URL;
    try {
      parsed = new URL(detail);
    } catch {
      throw new RecipeProvenanceError(
        'Provenance detail for a website source must be a valid URL',
      );
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new RecipeProvenanceError(
        'Provenance detail for a website source must be an http(s) URL',
      );
    }
    return {source: provenance.source, detail, author};
  }
  if (
    provenance.source === 'import_cookbook_photo' ||
    provenance.source === 'other'
  ) {
    return {
      source: provenance.source,
      detail: provenance.detail?.trim() ? provenance.detail.trim() : null,
      author,
    };
  }
  return {source: provenance.source, detail: null, author};
};

export const defaultVisibilityForProvenance = (
  provenance: RecipeProvenance,
): RecipeVisibility => {
  if (provenance.source === 'shared_clone') {
    return 'private';
  }
  if (provenance.source === 'other' && !provenance.detail) {
    return 'private';
  }
  // An explicit `unknown` provenance (#831) satisfies the recorded-
  // provenance requirement for an explicit make-public action, but a
  // new recipe does not publish itself by default on an unknown source.
  if (provenance.source === 'unknown') {
    return 'private';
  }
  return 'public';
};
