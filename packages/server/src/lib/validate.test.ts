import {IncomingMessage} from 'node:http';
import {Socket} from 'node:net';

import type {Request, Response} from 'express';
import {jest} from '@jest/globals';
import {z} from 'zod';

import {
  AiResponseParseError,
  extractJsonFromAiText,
  parseAiJson,
  validate,
} from './validate.js';

const TestSchema = z.object({name: z.string().min(1)});

const makeRes = () => {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({json});
  return {status, json} as unknown as Response;
};

const makeReq = (body: unknown) => {
  const req = new IncomingMessage(new Socket()) as unknown as Request;
  req.body = body;
  return req;
};

describe('validate', () => {
  test('returns {ok: true, data} when body matches schema', () => {
    const req = makeReq({name: 'Alice'});
    const res = makeRes();
    const result = validate(TestSchema, req, res);
    expect(result).toEqual({ok: true, data: {name: 'Alice'}});
    expect((res.status as jest.Mock).mock.calls).toHaveLength(0);
  });

  test('calls res.status(400).json and returns {ok: false} when body is invalid', () => {
    const req = makeReq({name: ''});
    const res = makeRes();
    const result = validate(TestSchema, req, res);
    expect(result).toEqual({ok: false});
    expect((res.status as jest.Mock).mock.calls).toEqual([[400]]);
  });

  test('400 response includes error and issues fields', () => {
    const req = makeReq({});
    const res = makeRes();
    validate(TestSchema, req, res);
    const jsonMock = (
      (res.status as jest.Mock).mock.results[0]?.value as {json: jest.Mock}
    ).json;
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        error: 'Validation failed',
        issues: expect.any(Array) as unknown[],
      }),
    );
  });
});

describe('extractJsonFromAiText', () => {
  test('strips markdown json code fences', () => {
    expect(extractJsonFromAiText('```json\n{"name":"Bob"}\n```')).toBe(
      '{"name":"Bob"}',
    );
  });
});

describe('parseAiJson', () => {
  test('returns parsed and validated data for valid input', () => {
    const data = parseAiJson(TestSchema, '{"name":"Bob"}');
    expect(data).toEqual({name: 'Bob'});
  });

  test('parses JSON wrapped in markdown code fences', () => {
    const data = parseAiJson(TestSchema, '```json\n{"name":"Bob"}\n```');
    expect(data).toEqual({name: 'Bob'});
  });

  test('throws AiResponseParseError on invalid JSON', () => {
    expect(() => parseAiJson(TestSchema, 'not json')).toThrow(
      AiResponseParseError,
    );
  });

  test('throws AiResponseParseError when JSON does not match schema', () => {
    expect(() => parseAiJson(TestSchema, '{"name":""}')).toThrow(
      AiResponseParseError,
    );
  });

  test('rethrows unexpected errors from JSON parsing', () => {
    const parseSpy = jest.spyOn(JSON, 'parse').mockImplementation(() => {
      throw new TypeError('unexpected parse failure');
    });
    expect(() => parseAiJson(TestSchema, '{"name":"Bob"}')).toThrow(TypeError);
    parseSpy.mockRestore();
  });
});
