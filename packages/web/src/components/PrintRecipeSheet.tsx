import {buildPrintBodyHtml, type PrintRecipeSource} from '@eciperay/client';
import {useEffect, useState} from 'react';
import {createPortal, flushSync} from 'react-dom';

/**
 * The print-only recipe sheet (#1065): the browser's own print
 * (Ctrl+P / browser menu) prints the page itself, and the details page
 * has no print layout of its own — the Print button sidesteps that by
 * printing a purpose-built document from a hidden iframe
 * (lib/printRecipe). This sheet gives the page the same output: it
 * renders the button document's body markup (buildPrintBodyHtml, the
 * shared @eciperay/client builder) and the print rules in index.css
 * hide everything else under @media print and show only this sheet,
 * so both print paths produce the same clean recipe format — no app
 * chrome, no hero, no action buttons.
 *
 * The sheet is NOT rendered during normal (non-print) viewing: it is
 * mounted only for printing, on `beforeprint` (and on a
 * matchMedia('print') change to printing), with flushSync so it is
 * in the DOM before the browser snapshots the page for the print
 * preview, and unmounted again on `afterprint` (and on the media
 * query changing back). Keeping it out of the normal DOM matters:
 * an always-mounted, display:none copy duplicates every recipe text
 * node, which breaks text queries (Testing Library getByText and
 * Playwright strict mode resolve to two elements) and pollutes the
 * accessibility / find-in-page surface even when aria-hidden.
 *
 * When mounted, the sheet portals to <body> so the print rules can
 * hide the whole app root (header, footer, the DS screen layout)
 * with one body-level rule instead of reaching into the design
 * system's page structure, which this host does not own. The content
 * duplicates the on-screen recipe, so it is hidden from assistive
 * technology. It carries an id, not a className: the scoped-files
 * lint rule (no-page-styling) forbids className here, and the print
 * stylesheet targets the sheet by that id.
 */
export const PrintRecipeSheet = ({recipe}: {recipe: PrintRecipeSource}) => {
  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    const show = () => {
      flushSync(() => {
        setIsPrinting(true);
      });
    };
    const hide = () => {
      setIsPrinting(false);
    };
    const onMediaChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        show();
      } else {
        hide();
      }
    };

    window.addEventListener('beforeprint', show);
    window.addEventListener('afterprint', hide);

    let media: MediaQueryList | null = null;
    try {
      media = window.matchMedia('print');
    } catch {
      media = null;
    }
    if (media) {
      media.addEventListener('change', onMediaChange);
    }

    return () => {
      window.removeEventListener('beforeprint', show);
      window.removeEventListener('afterprint', hide);
      if (media) {
        media.removeEventListener('change', onMediaChange);
      }
    };
  }, []);

  if (!isPrinting) {
    return null;
  }

  return createPortal(
    <div
      id="print-recipe-sheet"
      aria-hidden="true"
      // The builder escapes every interpolated value (see
      // buildPrintHtml's tests), so the markup is safe to inject.
      dangerouslySetInnerHTML={{__html: buildPrintBodyHtml(recipe)}}
    />,
    document.body,
  );
};
