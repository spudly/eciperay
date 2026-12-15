import {createContext, useContext, type ReactNode} from 'react';

const DocumentOriginContext = createContext<string | undefined>(undefined);

/**
 * The origin the current document was requested from, for the code
 * that builds absolute URLs while rendering (page-head canonicals,
 * JSON-LD): on the server there is no window.location to read — the
 * SSR entry supplies the request's origin through this provider
 * (#984). In the browser no provider is mounted and the hook reads
 * the document's own origin, exactly as the render-time
 * window.location reads it replaces did.
 */
export const DocumentOriginProvider = ({
  children,
  origin,
}: {
  children: ReactNode;
  origin: string;
}) => (
  <DocumentOriginContext.Provider value={origin}>
    {children}
  </DocumentOriginContext.Provider>
);

export const useDocumentOrigin = (): string =>
  useContext(DocumentOriginContext) ?? window.location.origin;
