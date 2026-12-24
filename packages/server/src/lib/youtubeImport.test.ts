import {
  buildYouTubeImportText,
  fetchYouTubeVideoText,
  parseYouTubeVideoId,
  selectBestCaptionTrack,
  YouTubeImportError,
  type CaptionTrack,
} from './youtubeImport.js';

const track = (overrides: Partial<CaptionTrack>): CaptionTrack => ({
  baseUrl: 'https://www.youtube.com/api/timedtext?v=abc&lang=en',
  languageCode: 'en',
  ...overrides,
});

const jsonResponse = (body: unknown, ok = true, status = 200) =>
  ({
    ok,
    status,
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body)),
    body: {cancel: () => Promise.resolve()},
  }) as unknown as Response;

const textResponse = (body: string, ok = true, status = 200) =>
  ({
    ok,
    status,
    json: () => Promise.reject(new Error('not json')),
    text: () => Promise.resolve(body),
    body: {cancel: () => Promise.resolve()},
  }) as unknown as Response;

const PLAYER_WITH_TRACKS = {
  playabilityStatus: {status: 'OK'},
  videoDetails: {
    title: 'Corn Pop Crack!',
    shortDescription: 'Ingredients: 1 bag corn pops, 1 cup sugar',
    author: 'Ken Click',
  },
  captions: {
    playerCaptionsTracklistRenderer: {
      captionTracks: [
        {
          baseUrl: 'https://www.youtube.com/api/timedtext?v=x&kind=asr',
          languageCode: 'en',
          kind: 'asr',
          name: {simpleText: 'English (auto-generated)'},
        },
        {
          baseUrl: 'https://www.youtube.com/api/timedtext?v=x&manual',
          languageCode: 'en',
          name: {simpleText: 'English'},
        },
      ],
    },
  },
};

const JSON3 =
  JSON.stringify({
    events: [
      {segs: [{utf8: 'Mix the sugar'}]},
      {segs: [{utf8: 'and butter\n'}, {utf8: 'together'}]},
      {},
      {segs: [{utf8: '  '}]},
    ],
  });

describe('parseYouTubeVideoId (#1403)', () => {
  test.each([
    ['https://www.youtube.com/watch?v=jhTV68uWtbI', 'jhTV68uWtbI'],
    ['https://youtube.com/watch?v=jhTV68uWtbI&t=42s', 'jhTV68uWtbI'],
    ['https://m.youtube.com/watch?v=jhTV68uWtbI', 'jhTV68uWtbI'],
    ['https://youtu.be/jhTV68uWtbI', 'jhTV68uWtbI'],
    ['https://youtu.be/jhTV68uWtbI?si=share', 'jhTV68uWtbI'],
    ['https://www.youtube.com/shorts/jhTV68uWtbI', 'jhTV68uWtbI'],
    ['https://www.youtube.com/embed/jhTV68uWtbI', 'jhTV68uWtbI'],
    ['https://www.youtube.com/live/jhTV68uWtbI', 'jhTV68uWtbI'],
  ])('detects %s', (url, expected) => {
    expect(parseYouTubeVideoId(url)).toBe(expected);
  });

  test.each([
    'https://www.youtube.com/@KenClick',
    'https://www.youtube.com/playlist?list=PL123',
    'https://www.youtube.com/watch?v=short',
    'https://youtu.be/',
    'https://vimeo.com/12345678901',
    'https://recipe.example.com/watch?v=jhTV68uWtbI',
    'not-a-url',
  ])('returns null for %s', url => {
    expect(parseYouTubeVideoId(url)).toBeNull();
  });

  test('returns null for a non-http(s) YouTube URL', () => {
    expect(
      parseYouTubeVideoId('ftp://www.youtube.com/watch?v=jhTV68uWtbI'),
    ).toBeNull();
  });

  test('detects an http (not just https) watch URL', () => {
    expect(
      parseYouTubeVideoId('http://www.youtube.com/watch?v=jhTV68uWtbI'),
    ).toBe('jhTV68uWtbI');
  });

  test('returns null for a watch URL with no v parameter', () => {
    expect(parseYouTubeVideoId('https://www.youtube.com/watch?t=42s')).toBeNull();
  });
});

describe('selectBestCaptionTrack (#1403)', () => {
  test('prefers a manual track over an auto-generated one', () => {
    const asr = track({kind: 'asr', baseUrl: 'asr-url'});
    const manual = track({baseUrl: 'manual-url'});
    expect(selectBestCaptionTrack([asr, manual])?.baseUrl).toBe('manual-url');
  });

  test('prefers English within the same class', () => {
    const es = track({languageCode: 'es', baseUrl: 'es-url'});
    const en = track({languageCode: 'en-US', baseUrl: 'en-url'});
    expect(selectBestCaptionTrack([es, en])?.baseUrl).toBe('en-url');
  });

  test('a manual non-English track still beats an auto-generated English one', () => {
    const asrEn = track({kind: 'asr', baseUrl: 'asr-url'});
    const manualEs = track({languageCode: 'es', baseUrl: 'manual-url'});
    expect(selectBestCaptionTrack([asrEn, manualEs])?.baseUrl).toBe(
      'manual-url',
    );
  });

  test('falls back to auto-generated when it is the only track', () => {
    const asr = track({kind: 'asr'});
    expect(selectBestCaptionTrack([asr])).toBe(asr);
  });

  test('returns null for no tracks', () => {
    expect(selectBestCaptionTrack([])).toBeNull();
  });

  test('returns null when the only track slot is empty', () => {
    expect(
      selectBestCaptionTrack([undefined as unknown as CaptionTrack]),
    ).toBeNull();
  });
});

describe('fetchYouTubeVideoText (#1403)', () => {
  test('returns description + transcript from the best (manual) track', async () => {
    const requested: string[] = [];
    const fetchFn = ((input: unknown) => {
      const url = String(input);
      requested.push(url);
      if (url.includes('youtube.com/watch')) {
        return Promise.resolve(
          textResponse('<html>"INNERTUBE_API_KEY":"test-key"</html>'),
        );
      }
      return Promise.resolve(
        url.includes('youtubei')
          ? jsonResponse(PLAYER_WITH_TRACKS)
          : textResponse(JSON3),
      );
    }) as typeof fetch;
    const video = await fetchYouTubeVideoText('jhTV68uWtbI', fetchFn);
    expect(video.title).toBe('Corn Pop Crack!');
    expect(video.author).toBe('Ken Click');
    expect(video.description).toContain('1 bag corn pops');
    expect(video.transcript).toBe('Mix the sugar\nand butter together');
    expect(video.isAutoGeneratedCaption).toBe(false);
    // The manual track's baseUrl was used, with json3 requested.
    expect(requested[2]).toContain('manual');
    expect(requested[2]).toContain('fmt=json3');
  });

  test('throws no_transcript when the video has no caption tracks', async () => {
    const fetchFn = ((input: unknown) => {
      const url = String(input);
      if (url.includes('youtube.com/watch')) {
        return Promise.resolve(
          textResponse('<html>"INNERTUBE_API_KEY":"test-key"</html>'),
        );
      }
      return Promise.resolve(
        jsonResponse({
          playabilityStatus: {status: 'OK'},
          videoDetails: {title: 'No captions', shortDescription: 'desc'},
        }),
      );
    }) as typeof fetch;
    await expect(fetchYouTubeVideoText('jhTV68uWtbI', fetchFn)).rejects.toEqual(
      expect.objectContaining<Partial<YouTubeImportError>>({
        kind: 'no_transcript',
      }),
    );
    await expect(fetchYouTubeVideoText('jhTV68uWtbI', fetchFn)).rejects.toThrow(
      /no transcript/,
    );
  });

  test('throws refused when the player endpoint answers non-OK', async () => {
    const fetchFn = (() =>
      Promise.resolve(jsonResponse({}, false, 403))) as typeof fetch;
    await expect(fetchYouTubeVideoText('jhTV68uWtbI', fetchFn)).rejects.toEqual(
      expect.objectContaining<Partial<YouTubeImportError>>({kind: 'refused'}),
    );
  });

  test('throws refused when playability is not OK (bot-wall / login wall)', async () => {
    const fetchFn = ((input: unknown) => {
      const url = String(input);
      if (url.includes('youtube.com/watch')) {
        return Promise.resolve(
          textResponse('<html>"INNERTUBE_API_KEY":"test-key"</html>'),
        );
      }
      return Promise.resolve(
        jsonResponse({
          playabilityStatus: {status: 'LOGIN_REQUIRED', reason: 'Sign in'},
        }),
      );
    }) as typeof fetch;
    await expect(fetchYouTubeVideoText('jhTV68uWtbI', fetchFn)).rejects.toThrow(
      /YouTube refused/,
    );
  });

  test('throws refused when the fetch itself fails', async () => {
    const fetchFn = (() =>
      Promise.reject(new Error('network down'))) as typeof fetch;
    await expect(fetchYouTubeVideoText('jhTV68uWtbI', fetchFn)).rejects.toEqual(
      expect.objectContaining<Partial<YouTubeImportError>>({kind: 'refused'}),
    );
  });

  test('throws refused when the caption track delivers no text', async () => {
    const fetchFn = ((input: unknown) => {
      const url = String(input);
      if (url.includes('youtube.com/watch')) {
        return Promise.resolve(
          textResponse('<html>"INNERTUBE_API_KEY":"test-key"</html>'),
        );
      }
      return Promise.resolve(
        url.includes('youtubei')
          ? jsonResponse(PLAYER_WITH_TRACKS)
          : textResponse(''),
      );
    }) as typeof fetch;
    await expect(fetchYouTubeVideoText('jhTV68uWtbI', fetchFn)).rejects.toEqual(
      expect.objectContaining<Partial<YouTubeImportError>>({kind: 'refused'}),
    );
  });
});

describe('fetchYouTubeVideoText — embedded response and fetch failures (#1403)', () => {
  const WATCH_WITH_KEY = '<html>"INNERTUBE_API_KEY":"test-key"</html>';

  // Routes a fake fetch by URL: watch page, innertube player, caption
  // track. Any leg may be overridden per test.
  const routedFetch = (legs: {
    watch: () => Promise<Response>;
    player?: () => Promise<Response>;
    captions?: () => Promise<Response>;
  }) =>
    ((input: unknown) => {
      const url = String(input);
      if (url.includes('youtube.com/watch')) {
        return legs.watch();
      }
      if (url.includes('youtubei')) {
        return (legs.player ?? (() => Promise.resolve(jsonResponse(PLAYER_WITH_TRACKS))))();
      }
      return (legs.captions ?? (() => Promise.resolve(textResponse(JSON3))))();
    }) as typeof fetch;

  const watchWithKey = () => Promise.resolve(textResponse(WATCH_WITH_KEY));

  // A non-OK response whose body cancel rejects: releasing the
  // connection must never mask the refusal outcome.
  const failingCancelResponse = () =>
    ({
      ok: false,
      status: 403,
      json: () => Promise.reject(new Error('not json')),
      text: () => Promise.resolve(''),
      body: {cancel: () => Promise.reject(new Error('cancel failed'))},
    }) as unknown as Response;

  test('uses the embedded ytInitialPlayerResponse when the watch page has no API key', async () => {
    const embedded = {
      ...PLAYER_WITH_TRACKS,
      videoDetails: {
        ...PLAYER_WITH_TRACKS.videoDetails,
        // Braces and an escaped quote inside a string exercise the
        // brace-matching scanner's string handling.
        shortDescription: 'Ingredients: 1 } cup "brown" sugar',
      },
    };
    const fetchFn = routedFetch({
      watch: () =>
        Promise.resolve(
          textResponse(
            `<html><script>var ytInitialPlayerResponse = ${JSON.stringify(embedded)};</script></html>`,
          ),
        ),
    });
    const video = await fetchYouTubeVideoText('jhTV68uWtbI', fetchFn);
    expect(video.title).toBe('Corn Pop Crack!');
    expect(video.description).toBe('Ingredients: 1 } cup "brown" sugar');
    expect(video.transcript).toBe('Mix the sugar\nand butter together');
  });

  test('throws refused when the embedded player response is not playable', async () => {
    const embedded = {playabilityStatus: {status: 'LOGIN_REQUIRED'}};
    const fetchFn = routedFetch({
      watch: () =>
        Promise.resolve(
          textResponse(
            `<html>ytInitialPlayerResponse = ${JSON.stringify(embedded)};</html>`,
          ),
        ),
    });
    await expect(fetchYouTubeVideoText('jhTV68uWtbI', fetchFn)).rejects.toEqual(
      expect.objectContaining<Partial<YouTubeImportError>>({kind: 'refused'}),
    );
  });

  test.each([
    ['no key and no embedded response', '<html>no player here</html>'],
    ['a marker with no JSON object after it', '<html>ytInitialPlayerResponse</html>'],
    [
      'an unbalanced embedded object',
      '<html>ytInitialPlayerResponse = {"playabilityStatus":</html>',
    ],
    ['an unparseable embedded object', '<html>ytInitialPlayerResponse = {nope};</html>'],
  ])('throws refused when the watch page carries %s', async (_label, html) => {
    const fetchFn = routedFetch({watch: () => Promise.resolve(textResponse(html))});
    await expect(fetchYouTubeVideoText('jhTV68uWtbI', fetchFn)).rejects.toEqual(
      expect.objectContaining<Partial<YouTubeImportError>>({kind: 'refused'}),
    );
  });

  test('throws refused when the watch page answers non-OK and its body cancel fails', async () => {
    const fetchFn = routedFetch({watch: () => Promise.resolve(failingCancelResponse())});
    await expect(fetchYouTubeVideoText('jhTV68uWtbI', fetchFn)).rejects.toEqual(
      expect.objectContaining<Partial<YouTubeImportError>>({kind: 'refused'}),
    );
  });

  test('throws refused when the player request itself fails', async () => {
    const fetchFn = routedFetch({
      watch: watchWithKey,
      player: () => Promise.reject(new Error('network down')),
    });
    await expect(fetchYouTubeVideoText('jhTV68uWtbI', fetchFn)).rejects.toEqual(
      expect.objectContaining<Partial<YouTubeImportError>>({kind: 'refused'}),
    );
  });

  test('throws refused when the player endpoint answers non-OK and its body cancel fails', async () => {
    const fetchFn = routedFetch({
      watch: watchWithKey,
      player: () => Promise.resolve(failingCancelResponse()),
    });
    await expect(fetchYouTubeVideoText('jhTV68uWtbI', fetchFn)).rejects.toEqual(
      expect.objectContaining<Partial<YouTubeImportError>>({kind: 'refused'}),
    );
  });

  test('throws refused when the player response is not JSON', async () => {
    const fetchFn = routedFetch({
      watch: watchWithKey,
      player: () =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.reject(new Error('not json')),
          text: () => Promise.resolve('<html>'),
          body: {cancel: () => Promise.resolve()},
        } as unknown as Response),
    });
    await expect(fetchYouTubeVideoText('jhTV68uWtbI', fetchFn)).rejects.toEqual(
      expect.objectContaining<Partial<YouTubeImportError>>({kind: 'refused'}),
    );
  });

  test('throws refused when the caption request itself fails', async () => {
    const fetchFn = routedFetch({
      watch: watchWithKey,
      captions: () => Promise.reject(new Error('network down')),
    });
    await expect(fetchYouTubeVideoText('jhTV68uWtbI', fetchFn)).rejects.toEqual(
      expect.objectContaining<Partial<YouTubeImportError>>({kind: 'refused'}),
    );
  });

  test('throws refused when the caption endpoint answers non-OK and its body cancel fails', async () => {
    const fetchFn = routedFetch({
      watch: watchWithKey,
      captions: () => Promise.resolve(failingCancelResponse()),
    });
    await expect(fetchYouTubeVideoText('jhTV68uWtbI', fetchFn)).rejects.toEqual(
      expect.objectContaining<Partial<YouTubeImportError>>({kind: 'refused'}),
    );
  });

  test('throws refused when the caption payload has no events array', async () => {
    const fetchFn = routedFetch({
      watch: watchWithKey,
      captions: () => Promise.resolve(textResponse('{"events":"nope"}')),
    });
    await expect(fetchYouTubeVideoText('jhTV68uWtbI', fetchFn)).rejects.toEqual(
      expect.objectContaining<Partial<YouTubeImportError>>({kind: 'refused'}),
    );
  });

  test('skips caption track entries missing a URL or language', async () => {
    const player = {
      playabilityStatus: {status: 'OK'},
      videoDetails: {title: 'T', shortDescription: 'D', author: 'A'},
      captions: {
        playerCaptionsTracklistRenderer: {
          captionTracks: [
            {languageCode: 'en'},
            {baseUrl: 'https://www.youtube.com/api/timedtext?v=x&no-lang'},
            null,
            {
              baseUrl: 'https://www.youtube.com/api/timedtext?v=x&manual',
              languageCode: 'en',
              name: {simpleText: 'English'},
            },
          ],
        },
      },
    };
    const requested: string[] = [];
    const base = routedFetch({
      watch: watchWithKey,
      player: () => Promise.resolve(jsonResponse(player)),
    });
    const fetchFn = ((input: unknown, init?: unknown) => {
      requested.push(String(input));
      return base(String(input), init as RequestInit | undefined);
    }) as typeof fetch;
    const video = await fetchYouTubeVideoText('jhTV68uWtbI', fetchFn);
    expect(video.transcript).toBe('Mix the sugar\nand butter together');
    expect(requested.at(-1)).toContain('manual');
  });

  test('ignores caption segments that carry no text', async () => {
    const mixedJson3 = JSON.stringify({
      events: [
        {segs: [{utf8: 'Keep'}, {}, {utf8: 42}, null, {utf8: ' this'}]},
      ],
    });
    const fetchFn = routedFetch({
      watch: watchWithKey,
      captions: () => Promise.resolve(textResponse(mixedJson3)),
    });
    const video = await fetchYouTubeVideoText('jhTV68uWtbI', fetchFn);
    expect(video.transcript).toBe('Keep this');
  });

  test('returns null title/author and an empty description when the player omits them', async () => {
    const player = {
      playabilityStatus: {status: 'OK'},
      captions: {
        playerCaptionsTracklistRenderer: {
          captionTracks: [
            {
              baseUrl: 'https://www.youtube.com/api/timedtext?v=x&manual',
              languageCode: 'en',
            },
          ],
        },
      },
    };
    const fetchFn = routedFetch({
      watch: watchWithKey,
      player: () => Promise.resolve(jsonResponse(player)),
    });
    const video = await fetchYouTubeVideoText('jhTV68uWtbI', fetchFn);
    expect(video.title).toBeNull();
    expect(video.author).toBeNull();
    expect(video.description).toBe('');
    expect(video.captionLanguage).toBe('en');
  });
});

describe('buildYouTubeImportText (#1403)', () => {
  test('places title and description before the transcript', () => {
    const text = buildYouTubeImportText({
      title: 'Corn Pop Crack!',
      author: 'Ken Click',
      description: 'Ingredients: corn pops',
      transcript: 'Mix everything',
      captionLanguage: 'en',
      isAutoGeneratedCaption: false,
    });
    expect(text.indexOf('Corn Pop Crack!')).toBeLessThan(
      text.indexOf('Ingredients'),
    );
    expect(text.indexOf('Ingredients')).toBeLessThan(
      text.indexOf('Mix everything'),
    );
    expect(text).toContain('Video transcript:');
  });
});
