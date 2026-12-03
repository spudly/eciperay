// @eciperay/client has no @types/react-dom dependency (only packages/web
// does), so react-dom/client ships no declarations for this package's
// typecheck. Declare the one entry point the tests use.
declare module 'react-dom/client' {
  import type {ReactNode} from 'react';

  export type Root = {
    render: (children: ReactNode) => void;
    unmount: () => void;
  };

  export function createRoot(container: Element | DocumentFragment): Root;
}
