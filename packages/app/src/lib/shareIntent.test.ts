import {
  classifySharePayload,
  clearLastConsumedShare,
  clearPendingSharePayload,
  consumeShareDelivery,
  holdPendingSharePayload,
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
  // second, in either order, must be treated as the same share.
  test('accepts the first delivery and rejects an identical one inside the window', () => {
    const payload = {kind: 'url', url: 'https://example.com/recipe'} as const;
    expect(consumeShareDelivery(payload, 1000)).toBe(true);
    expect(consumeShareDelivery(payload, 2500)).toBe(false);
  });

  test('accepts an identical payload again after the window', () => {
    const payload = {kind: 'url', url: 'https://example.com/recipe'} as const;
    expect(consumeShareDelivery(payload, 1000)).toBe(true);
    expect(consumeShareDelivery(payload, 1000 + 6000)).toBe(true);
  });

  test('accepts a different payload inside the window', () => {
    expect(
      consumeShareDelivery({kind: 'url', url: 'https://example.com/a'}, 1000),
    ).toBe(true);
    expect(
      consumeShareDelivery({kind: 'url', url: 'https://example.com/b'}, 1500),
    ).toBe(true);
  });

  test('distinguishes payload kinds with the same text', () => {
    expect(
      consumeShareDelivery({kind: 'url', url: 'https://example.com/a'}, 1000),
    ).toBe(true);
    expect(
      consumeShareDelivery({kind: 'text', text: 'https://example.com/a'}, 1500),
    ).toBe(true);
  });

  test('rejects a duplicate image delivery with identical files', () => {
    const payload: ClassifiedSharePayload = {
      kind: 'image',
      files: [{mimeType: 'image/jpeg', path: '/cache/a.jpg'}],
    };
    expect(consumeShareDelivery(payload, 1000)).toBe(true);
    expect(consumeShareDelivery(payload, 2000)).toBe(false);
  });

  test('signs image files with missing path and mime type', () => {
    const payload: ClassifiedSharePayload = {
      kind: 'image',
      files: [{mimeType: null, path: null}],
    };
    expect(consumeShareDelivery(payload, 1000)).toBe(true);
    expect(consumeShareDelivery(payload, 2000)).toBe(false);
  });

  test('tracks none payloads like any other delivery', () => {
    expect(consumeShareDelivery({kind: 'none'}, 1000)).toBe(true);
    expect(consumeShareDelivery({kind: 'none'}, 2000)).toBe(false);
  });

  test('defaults to the current time when none is given', () => {
    const payload = {kind: 'text', text: 'Pasta'} as const;
    expect(consumeShareDelivery(payload)).toBe(true);
    expect(consumeShareDelivery(payload)).toBe(false);
  });
});
