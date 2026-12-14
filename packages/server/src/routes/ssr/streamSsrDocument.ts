import {Writable} from 'node:stream';

import type {Response} from 'express';
import type {
  PipeableStream,
  RenderToPipeableStreamOptions,
} from 'react-dom/server';

import type {SsrDocumentTemplate} from '../../lib/ssrDocumentTemplate.js';

/**
 * Stream one SSR render inside the built SPA document (#793): the
 * shared document streamer for every row of the SSR route table
 * (ssrRouteTable.ts, #984 tranche T1) — each route's serve function
 * supplies its own `startRender`, and this function owns the
 * streaming discipline for all of them. The template head goes out
 * first, the rendered page stream pipes into `#root`, and the
 * template tail (carrying the client bundle's module script tag)
 * closes the document. Status and cache headers are the
 * caller's — set before calling. Render error callbacks keep the
 * routes' existing discipline: a shell error before anything was sent
 * becomes a plain non-cacheable 500; the caller must have set a
 * `no-store` cache header path for that case (the callbacks here reset
 * Cache-Control to no-store before sending).
 */
export const streamSsrDocument = async (
  res: Response,
  template: SsrDocumentTemplate,
  startRender: (
    options: RenderToPipeableStreamOptions,
  ) => Promise<PipeableStream>,
): Promise<void> => {
  // The renderer is async (its warm-up pass completes before the
  // served stream exists), so onShellReady can fire before the stream
  // has been assigned here — pipe from whichever arrives second.
  let shellReady = false;
  let stream: PipeableStream | undefined;
  const pipeWhenReady = (): void => {
    if (!shellReady || stream === undefined) {
      return;
    }
    res.write(template.head);
    const sink = new Writable({
      write(chunk, _encoding, callback) {
        res.write(chunk as Buffer);
        callback();
      },
      final(callback) {
        res.write(template.tail);
        res.end();
        callback();
      },
    });
    stream.pipe(sink);
  };
  try {
    stream = await startRender({
      onShellReady() {
        shellReady = true;
        pipeWhenReady();
      },
      onShellError() {
        if (!res.headersSent) {
          res.set('Cache-Control', 'no-store');
          res.status(500).type('text/html');
          res.send('<h1>Something went wrong</h1>');
        }
      },
      onError() {
        if (!res.headersSent) {
          res.set('Cache-Control', 'no-store');
          res.status(500);
        }
      },
    });
  } catch (error) {
    if (!res.headersSent) {
      res.set('Cache-Control', 'no-store');
      res.status(500);
    }
    throw error;
  }
  pipeWhenReady();
};
