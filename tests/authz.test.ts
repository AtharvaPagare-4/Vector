import assert from 'node:assert/strict';
import test from 'node:test';
import { readBearerToken } from '../src/server/authz.ts';

test('readBearerToken accepts a bearer token and trims surrounding spaces', () => {
  assert.equal(readBearerToken('Bearer  token-value  '), 'token-value');
});

test('readBearerToken rejects missing, empty, and non-bearer authorization', () => {
  assert.equal(readBearerToken(undefined), null);
  assert.equal(readBearerToken('Bearer   '), null);
  assert.equal(readBearerToken('Basic dXNlcjpwYXNz'), null);
  assert.equal(readBearerToken('bearer token-value'), null);
});
