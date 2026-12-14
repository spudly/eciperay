import {
  classifySharePayload,
  clearLastConsumedShare,
  clearPendingSharePayload,
  consumeShareDelivery,
  holdPendingSharePayload,
  noteShareChannelIdle,
  peekPendingSharePayload,
  takePendingSharePayload,
} from './shareIntent';
import type {ClassifiedSharePayload} from './shareIntent';

describe('classifySharePayload', () => {
  test('classifies bare URL text as a url import', () => {
    expect(classifySharePayload({text: 'https://example.com/recipe'})).toEqual(
      {kind: 'url', url: 'https://example.com/recipe'},
    );
  });

  test('trims surrounding whitespace around a bare URL', () => {
    expect(
      classifySharePayload({text: '  https://example.com/recipe\n'}),
    ).toEqual({kind: 'url', url: 'https://example.com/recipe'});
  });

  test('classifies text containing a URL plus prose as a text import', () => {
    const text = 'Try this one: https://example.com/recipe — it is great';
    expect(classifySharePayload({text})).toEqual({kind: 'text', text});
  });

  test('classifies multiple images as an image import', () => {
    const files = [
      {mimeType: 'image/jpeg', path: '/cache/a.jpg'},
      {mimeType: 'image/png', path: '/cache/b.png'},
    ];
    expect(classifySharePayload({files})).toEqual({kind: 'image', files});
  });

  test('an image wins over accompanying text', () => {
    const files = [{mimeType: 'image/jpeg', path: '/cache/a.jpg'}];
    expect(
      classifySharePayload({files, text: 'https://example.com/recipe'}),
    ).toEqual({kind: 'image', files});
  });

  test('classifies a file with an unknown mime type as an image', () => {
    const files = [{path: '/cache/a'}];
    expect(classifySharePayload({files})).toEqual({kind: 'image', files});
  });

  test('ignores files whose mime type is known and not an image', () => {
    expect(
      classifySharePayload({
        files: [{mimeType: 'application/pdf', path: '/cache/a.pdf'}],
        text: 'Pasta\n\nBoil water.',
      }),
    ).toEqual({kind: 'text', text: 'Pasta\n\nBoil water.'});
  });

  test('classifies empty payloads as none', () => {
    expect(classifySharePayload({})).toEqual({kind: 'none'});
    expect(classifySharePayload({text: '   ', webUrl: null, files: []})).toEqual(
      {kind: 'none'},
    );
  });

  test('classifies the webUrl field as a url import', () => {
    expect(
      classifySharePayload({
        webUrl: 'https://example.com/recipe',
        text: 'https://example.com/recipe',
      }),
    ).toEqual({kind: 'url', url: 'https://example.com/recipe'});
  });

  test('classifies plain recipe text as a text import', () => {
    expect(classifySharePayload({text: 'Pasta\n\nBoil water.'})).toEqual({
      kind: 'text',
      text: 'Pasta\n\nBoil water.',
    });
  });

  test('classifies a single non-URL token as text (URL parse failure)', () => {
    // A single token with no whitespace reaches the URL constructor,
    // which throws — the classifier falls back to a text import.
    expect(classifySharePayload({text: 'Pasta'})).toEqual({
      kind: 'text',
      text: 'Pasta',
    });
  });

  test('falls through to text when webUrl is not a bare http(s) URL', () => {
    expect(
      classifySharePayload({
        webUrl: 'ftp://example.com/recipe',
        text: 'Pasta\n\nBoil water.',
      }),
    ).toEqual({kind: 'text', text: 'Pasta\n\nBoil water.'});
    expect(classifySharePayload({webUrl: 'not a url'})).toEqual({
      kind: 'none',
    });
  });

  test('does not treat a non-http(s) bare token as a url import', () => {
    expect(classifySharePayload({text: 'ftp://example.com/recipe'})).toEqual({
      kind: 'text',
      text: 'ftp://example.com/recipe',
    });
  });

  test('classifies an iOS webpage share (text plus webUrl) as a url import', () => {
    // The iOS share extension delivers a shared webpage with the page
    // URL in both text and webUrl (#749 tranche 2).
    expect(
      classifySharePayload({
        text: 'https://example.com/recipe',
        webUrl: 'https://example.com/recipe',
      }),
    ).toEqual({kind: 'url', url: 'https://example.com/recipe'});
  });

  test('classifies iOS app-group image files as an image import', () => {
    // The iOS share extension copies shared images into the shared app
    // group container and delivers file:// paths (#749 tranche 2).
    const files = [
      {
        mimeType: 'image/jpeg',
        path: 'file:///private/var/mobile/Containers/Shared/AppGroup/group.com.eciperay/IMG_0001.jpg',
      },
      {
        mimeType: 'image/jpeg',
        path: 'file:///private/var/mobile/Containers/Shared/AppGroup/group.com.eciperay/IMG_0002.jpg',
      },
    ];
    expect(classifySharePayload({files})).toEqual({kind: 'image', files});
  });
});

describe('pending share payload store', () => {
  beforeEach(() => {
    clearPendingSharePayload();
  });

  test('holds a payload until it is taken exactly once', () => {
    const payload = {kind: 'text', text: 'Pasta'} as const;
    holdPendingSharePayload(payload);
    expect(peekPendingSharePayload()).toEqual(payload);
    expect(takePendingSharePayload()).toEqual(payload);
    expect(takePendingSharePayload()).toBeNull();
  });

  test('holding a none payload clears the store', () => {
    holdPendingSharePayload({kind: 'text', text: 'Pasta'});
    holdPendingSharePayload({kind: 'none'});
    expect(peekPendingSharePayload()).toBeNull();
  });
});

describe('consumeShareDelivery', () => {
  beforeEach(() => {
    clearLastConsumedShare();
  });

  // A warm share is reported once per native path (direct OnNewIntent
  // delivery and the singleton refresh); whichever report arrives
  // second, in either order, must be treated as the same share. The
  // suppression lasts until the share channel is observed idle — a
  // duplicate report can never be preceded by an idle observation,
  // because it is read from the singleton the first report's handling
  // clears.
  test('accepts the first delivery and rejects an identical report of it', () => {
    const payload = {kind: 'url', url: 'https://example.com/recipe'} as const;
    expect(consumeShareDelivery(payload)).toBe(true);
    expect(consumeShareDelivery(payload)).toBe(false);
  });

  // A genuinely new share of the same content always follows a
  // background/foreground cycle, which idles the channel first — so
  // identical content delivered again still goes through.
  test('accepts an identical payload again once the channel has been idle', () => {
    const payload = {kind: 'url', url: 'https://example.com/recipe'} as const;
    expect(consumeShareDelivery(payload)).toBe(true);
    noteShareChannelIdle();
    expect(consumeShareDelivery(payload)).toBe(true);
  });

  test('accepts a different payload reported back to back', () => {
    expect(
      consumeShareDelivery({kind: 'url', url: 'https://example.com/a'}),
    ).toBe(true);
    expect(
      consumeShareDelivery({kind: 'url', url: 'https://example.com/b'}),
    ).toBe(true);
  });

  test('distinguishes payload kinds with the same text', () => {
    expect(
      consumeShareDelivery({kind: 'url', url: 'https://example.com/a'}),
    ).toBe(true);
    expect(
      consumeShareDelivery({kind: 'text', text: 'https://example.com/a'}),
    ).toBe(true);
  });

  // Only the most recent delivery is guarded: once a different share
  // has been consumed, an older payload arriving again is a new
  // delivery (its singleton slot was replaced by the newer share).
  test('accepts a payload matching an older delivery once a newer one was consumed', () => {
    const first = {kind: 'url', url: 'https://example.com/a'} as const;
    const second = {kind: 'url', url: 'https://example.com/b'} as const;
    expect(consumeShareDelivery(first)).toBe(true);
    expect(consumeShareDelivery(second)).toBe(true);
    expect(consumeShareDelivery(first)).toBe(true);
  });

  test('rejects a duplicate image delivery with identical files', () => {
    const payload: ClassifiedSharePayload = {
      kind: 'image',
      files: [{mimeType: 'image/jpeg', path: '/cache/a.jpg'}],
    };
    expect(consumeShareDelivery(payload)).toBe(true);
    expect(consumeShareDelivery(payload)).toBe(false);
  });

  test('signs image files with missing path and mime type', () => {
    const payload: ClassifiedSharePayload = {
      kind: 'image',
      files: [{mimeType: null, path: null}],
    };
    expect(consumeShareDelivery(payload)).toBe(true);
    expect(consumeShareDelivery(payload)).toBe(false);
  });

  // The native layer can assign the same shared image a different
  // timestamped cache path on each report; the provider metadata is
  // what identifies it as the same share.
  test('rejects a duplicate image whose cache path changed between reports', () => {
    const first: ClassifiedSharePayload = {
      kind: 'image',
      files: [
        {
          fileName: 'recipe.jpg',
          height: 1200,
          mimeType: 'image/jpeg',
          path: '/cache/IMG_1001.jpg',
          size: 2048,
          width: 900,
        },
      ],
    };
    const second: ClassifiedSharePayload = {
      kind: 'image',
      files: [
        {
          fileName: 'recipe.jpg',
          height: 1200,
          mimeType: 'image/jpeg',
          path: '/cache/IMG_2002.jpg',
          size: 2048,
          width: 900,
        },
      ],
    };
    expect(consumeShareDelivery(first)).toBe(true);
    expect(consumeShareDelivery(second)).toBe(false);
  });

  // Two different images can resolve to the same cache path when they
  // share a display name; differing metadata keeps the second one.
  test('accepts a different image that resolved to the same cache path', () => {
    const first: ClassifiedSharePayload = {
      kind: 'image',
      files: [
        {
          fileName: 'a.jpg',
          mimeType: 'image/jpeg',
          path: '/cache/recipe.jpg',
          size: 1000,
        },
      ],
    };
    const second: ClassifiedSharePayload = {
      kind: 'image',
      files: [
        {
          fileName: 'b.jpg',
          mimeType: 'image/jpeg',
          path: '/cache/recipe.jpg',
          size: 2000,
        },
      ],
    };
    expect(consumeShareDelivery(first)).toBe(true);
    expect(consumeShareDelivery(second)).toBe(true);
  });

  test('falls back to the path when a provider reports no metadata', () => {
    const payload: ClassifiedSharePayload = {
      kind: 'image',
      files: [{path: '/cache/x.jpg'}],
    };
    expect(consumeShareDelivery(payload)).toBe(true);
    expect(consumeShareDelivery(payload)).toBe(false);
  });

  test('identifies an image by size alone when that is all that is reported', () => {
    const payload: ClassifiedSharePayload = {
      kind: 'image',
      files: [{size: 500}],
    };
    expect(consumeShareDelivery(payload)).toBe(true);
    expect(consumeShareDelivery(payload)).toBe(false);
  });

  // MIME type alone cannot tell two images apart, so a MIME-only
  // entry is identified by its path: a different path is a different
  // share, the same path is the same share reported twice.
  test('keeps MIME-only images with different paths distinct', () => {
    const first: ClassifiedSharePayload = {
      kind: 'image',
      files: [{mimeType: 'image/jpeg', path: '/cache/a.jpg'}],
    };
    const second: ClassifiedSharePayload = {
      kind: 'image',
      files: [{mimeType: 'image/jpeg', path: '/cache/b.jpg'}],
    };
    expect(consumeShareDelivery(first)).toBe(true);
    expect(consumeShareDelivery(second)).toBe(true);
  });

  test('rejects a MIME-only image reported twice with the same path', () => {
    const payload: ClassifiedSharePayload = {
      kind: 'image',
      files: [{mimeType: 'image/jpeg', path: '/cache/a.jpg'}],
    };
    expect(consumeShareDelivery(payload)).toBe(true);
    expect(consumeShareDelivery(payload)).toBe(false);
  });

  test('identifies an image by name alone when no size is reported', () => {
    const payload: ClassifiedSharePayload = {
      kind: 'image',
      files: [{fileName: 'recipe.jpg', path: '/cache/a.jpg'}],
    };
    expect(consumeShareDelivery(payload)).toBe(true);
    expect(consumeShareDelivery(payload)).toBe(false);
  });

  test('tracks none payloads like any other delivery', () => {
    expect(consumeShareDelivery({kind: 'none'})).toBe(true);
    expect(consumeShareDelivery({kind: 'none'})).toBe(false);
  });

  // The full lifecycle: each delivery is guarded until the channel
  // idles, and the next delivery of the same content is guarded again
  // in its turn.
  test('re-guards each new delivery of the same content after an idle', () => {
    const payload = {kind: 'text', text: 'Pasta'} as const;
    expect(consumeShareDelivery(payload)).toBe(true);
    expect(consumeShareDelivery(payload)).toBe(false);
    noteShareChannelIdle();
    expect(consumeShareDelivery(payload)).toBe(true);
    expect(consumeShareDelivery(payload)).toBe(false);
  });
});
