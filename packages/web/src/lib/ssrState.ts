import type {Session} from '@supabase/supabase-js';
import type {DehydratedState} from '@tanstack/react-query';

import {serializeForInlineScript} from './scriptJson.js';

/** The id of the script element that carries the SSR state. */
export const SSR_STATE_ELEMENT_ID = '__ssr_state';

/**
 * The state a server render hands to the client entry (#984): the
 * session the server resolved for the request and the query cache
 * its route loaders filled, dehydrated. The server renders it into
 * the document as an inline JSON script; main.tsx parses it back
 * and hydrates with it, so the client's first render is the render
 * the server already made — same session, same data, no refetch and
 * no auth-loading flash.
 */
export type SsrState = {
  dehydratedState: DehydratedState;
  session: Session | null;
};

export const serializeSsrState = (state: SsrState): string =>
  serializeForInlineScript(state);

export const parseSsrState = (text: string): SsrState =>
  JSON.parse(text) as SsrState;
