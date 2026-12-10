import {buildPrintBodyHtml, type PrintRecipeSource} from '@eciperay/client';
import {createPortal} from 'react-dom';

/**
 * The print-only recipe sheet (#1065): the browser's own print
 * (Ctrl+P / browser menu) prints the page itself, and the details page
 * has no print layout of its own — the Print button sidesteps that by
 * printing a purpose-built document from a hidden iframe
 * (lib/printRecipe). This sheet gives the page the same output: it
 * renders the button document's body markup (buildPrintBodyHtml, the
 * shared @eciperay/client builder) hidden on screen, and the print
 * rules in index.css hide everything else under @media print and show
 * only this sheet, so both print paths produce the same clean recipe
 * format — no app chrome, no hero, no action buttons.
 *
 * The sheet portals to <body> so the print rules can hide the whole
 * app root (header, footer, the DS screen layout) with one
 * body-level rule instead of reaching into the design system's page
 * structure, which this host does not own. The content duplicates the
 * on-screen recipe, so it is hidden from assistive technology.
 */
export const PrintRecipeSheet = ({recipe}: {recipe: PrintRecipeSource}) =>
  createPortal(
    <div
      className="print-recipe-sheet"
      aria-hidden="true"
      // The builder escapes every interpolated value (see
      // buildPrintHtml's tests), so the markup is safe to inject.
      dangerouslySetInnerHTML={{__html: buildPrintBodyHtml(recipe)}}
    />,
    document.body,
  );
