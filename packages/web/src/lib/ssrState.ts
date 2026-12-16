import type {SupportedLocale} from '@eciperay/client';
import type {Session} from '@supabase/supabase-js';
import type {DehydratedState} from '@tanstack/react-query';

import {serializeForInlineScript} from './scriptJson.js';
import type {SsrDocumentAssets} from './ssrContract.js';

/** The id of the script element that carries the SSR state. */
export const SSR_STATE_ELEMENT_ID = '__ssr_state';

/**
 * The credential-free snapshot of the resolved session that is safe
 * to serialize into the document (#984): who the viewer is and when
 * the session expires — never the tokens. The browser's own auth
 * client restores the real session from its own storage right after
 * hydration; this snapshot only shapes the first render so it
 * matches the server's (signed-in chrome, no auth-loading flash).
 */
export type SsrSessionSnapshot = {
  expiresAt: number | null;
  user: Session['user'];
};

export const snapshotSession = (session: Session): SsrSessionSnapshot => ({
  expiresAt: session.expires_at ?? null,
  user: session.user,
});

/**
 * A tokenless Session rebuilt from a snapshot, for seeding the
 * client's first render. The empty token fields are deliberate:
 * nothing may read credentials from the seed — the browser auth
 * client replaces it with the real session from its own storage
 * during its restore, before any authenticated request is made.
 */
export const sessionFromSnapshot = (
  snapshot: SsrSessionSnapshot,
): Session => ({
  access_token: '',
  expires_at: snapshot.expiresAt ?? undefined,
  expires_in: 0,
  refresh_token: '',
  token_type: 'bearer',
  user: snapshot.user,
});

/**
 * The state a server render hands to the client entry (#984): the
 * session the server resolved for the request and the query cache
 * its route loaders filled, dehydrated. The server renders it into
 * the document as an inline JSON script; main.tsx parses it back
 * and hydrates with it, so the client's first render is the render
 * the server already made — same session, same data, no refetch and
 * no auth-loading flash. The document assets travel with it so the
 * client can render the identical document when it hydrates the
 * document itself, head and bundle tags included.
 */
export type SsrState = {
  assets: SsrDocumentAssets;
  dehydratedState: DehydratedState;
  locale: SupportedLocale;
  session: SsrSessionSnapshot | null;
};

export const serializeSsrState = (state: SsrState): string =>
  serializeForInlineScript(state);

export const parseSsrState = (text: string): SsrState =>
  JSON.parse(text) as SsrState;
