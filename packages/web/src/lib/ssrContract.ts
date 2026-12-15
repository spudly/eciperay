/**
 * The request contract between the Express SSR handler
 * (packages/server attachSsrRoutes) and this package's server entry
 * (ssrEntry.tsx), which the handler loads as a built bundle — the
 * two sides are separate packages, so each declares the shape and
 * the runtime honors it structurally.
 */
export type SsrDocumentAssets = {
  /** Client bundle entry scripts (module scripts from the built document). */
  scripts: string[];
  /** Stylesheet hrefs from the built document. */
  styles: string[];
};

export type AppSsrRequest = {
  /** The built document's assets, rendered into the SSR document. */
  assets: SsrDocumentAssets;
  /** The request's Cookie header, when it carried one. */
  cookieHeader?: string;
  /** The full request URL. */
  url: string;
};
