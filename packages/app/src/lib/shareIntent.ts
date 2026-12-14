// Classification + signed-out holding for content shared into the app
// through the system share sheet (#749: Android via intent filters,
// tranche 1; iOS via the ShareExtension target, tranche 2 — both
// delivered by expo-share-intent in the same shape). The classifier is
// pure so the routing rules stay
// testable without the native module; the pending store below it is the
// in-memory bridge that lets a share received while signed out resume
// once a session exists (nothing is persisted — a process death drops
// the held share, which matches the approved plan).

type SharePayloadFile = {
  fileName?: string | null;
  height?: number | null;
  mimeType?: string | null;
  path?: string | null;
  size?: number | null;
  width?: number | null;
};

export type SharePayload = {
  text?: string | null;
  webUrl?: string | null;
  files?: SharePayloadFile[] | null;
};

export type ClassifiedSharePayload =
  | {kind: 'image'; files: SharePayloadFile[]}
  | {kind: 'url'; url: string}
  | {kind: 'text'; text: string}
  | {kind: 'none'};

const parseBareHttpUrl = (candidate: string): string | null => {
  // A bare URL is a single token: any interior whitespace means the
  // text is prose that merely contains a link, which is a text import.
  if (candidate.length === 0 || /\s/.test(candidate)) {
    return null;
  }
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      ? candidate
      : null;
  } catch {
    return null;
  }
};

export const classifySharePayload = (
  payload: SharePayload,
): ClassifiedSharePayload => {
  // Detection order (approved plan): any image attachment wins, then a
  // URL, then any other non-empty text.
  const files = payload.files ?? [];
  if (files.length > 0) {
    // A file with an unknown mime type is treated as an image: share
    // providers do not always populate mimeType, and the image import
    // pipeline is the only file-based import. Files whose mime type is
    // known and is not an image are not importable as images.
    const imageFiles = files.filter(
      file => !file.mimeType || file.mimeType.startsWith('image/'),
    );
    if (imageFiles.length > 0) {
      return {kind: 'image', files: imageFiles};
    }
  }

  const webUrl = payload.webUrl?.trim() ?? '';
  if (webUrl.length > 0) {
    const parsedWebUrl = parseBareHttpUrl(webUrl);
    if (parsedWebUrl !== null) {
      return {kind: 'url', url: parsedWebUrl};
    }
  }

  const text = payload.text?.trim() ?? '';
  if (text.length > 0) {
    const bareUrl = parseBareHttpUrl(text);
    if (bareUrl !== null) {
      return {kind: 'url', url: bareUrl};
    }
    return {kind: 'text', text};
  }

  return {kind: 'none'};
};

// In-memory hold for a classified share that arrived while signed out.
// The ShareIntentRouter stores the payload here (and clears the native
// intent so it is not delivered twice) and consumes it once a session
// appears.
let pendingSharePayload: ClassifiedSharePayload | null = null;

export const holdPendingSharePayload = (
  payload: ClassifiedSharePayload,
): void => {
  pendingSharePayload = payload.kind === 'none' ? null : payload;
};

export const peekPendingSharePayload = (): ClassifiedSharePayload | null =>
  pendingSharePayload;

export const takePendingSharePayload = (): ClassifiedSharePayload | null => {
  const payload = pendingSharePayload;
  pendingSharePayload = null;
  return payload;
};

export const clearPendingSharePayload = (): void => {
  pendingSharePayload = null;
};

// Duplicate-delivery guard (#1097): one warm share can be reported by
// expo-share-intent twice. The module's OnNewIntent handler emits
// onChange directly when the activity forwards the intent, and the
// AppState-active refresh can then return the same intent a second
// time from the singleton MainActivity stores in onNewIntent — the
// router's clearShareIntent only wins that race if its effect commits
// before the refresh reads the singleton.
//
// Suppression is keyed on the delivery lifecycle, not the clock: the
// last consumed payload's signature is held until the share channel
// reaches a genuine new-delivery boundary (noteShareChannelIdle —
// the router calls it when the app backgrounds, NOT when the hook
// reports no share intent: the router's own resetShareIntent clears
// the hook state after every delivery, so an idle hook state is
// reset-induced and a delayed duplicate report can still follow it).
// A duplicate report can only be emitted by the native layer reading
// the singleton before the router's clearShareIntent nulls it, so a
// duplicate can never be preceded by the app backgrounding; a
// genuinely new share always follows a background/foreground cycle
// (the user leaves for the source app, and the hook resets on
// background), so identical content delivered again still goes
// through.
let lastConsumedShareSignature: string | null = null;

const shareDeliverySignature = (payload: ClassifiedSharePayload): string => {
  if (payload.kind === 'url') {
    return `url:${payload.url}`;
  }
  if (payload.kind === 'text') {
    return `text:${payload.text}`;
  }
  if (payload.kind === 'image') {
    const files = payload.files.map(shareFileIdentity).join(',');
    return `image:${files}`;
  }
  return 'none';
};

// A shared file's identity comes from the source provider's metadata
// when that metadata can tell files apart: a file name or a size is
// identical for both reports of one share, while the resolved cache
// path is not (the native layer can hand the same image a fresh
// timestamped cache file per report, and two different same-named
// images the same cache path). Without a name or size — a MIME-type-
// only entry, say — the metadata cannot distinguish files at all, so
// the path is the identity and distinct paths stay distinct shares.
const shareFileIdentity = (file: SharePayloadFile): string => {
  if (file.fileName != null || file.size != null) {
    return [
      file.fileName ?? '',
      file.size ?? '',
      file.width ?? '',
      file.height ?? '',
      file.mimeType ?? '',
    ].join('|');
  }
  return `${file.path ?? ''}|${file.mimeType ?? ''}`;
};

// Returns true for the first delivery of a payload and false for a
// duplicate report of that same delivery — a second report of the
// payload most recently consumed, with no new-delivery boundary
// observed since (see noteShareChannelIdle).
export const consumeShareDelivery = (
  payload: ClassifiedSharePayload,
): boolean => {
  const signature = shareDeliverySignature(payload);
  if (signature === lastConsumedShareSignature) {
    return false;
  }
  lastConsumedShareSignature = signature;
  return true;
};

// Marks a genuine new-delivery boundary: the app has backgrounded
// since the last delivery, so the next report — even of identical
// content — is a new delivery, not a duplicate of the last one.
export const noteShareChannelIdle = (): void => {
  lastConsumedShareSignature = null;
};

export const clearLastConsumedShare = (): void => {
  lastConsumedShareSignature = null;
};
