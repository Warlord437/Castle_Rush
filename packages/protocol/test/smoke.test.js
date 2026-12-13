import { test } from 'node:test';
import assert from 'node:assert/strict';
import { API_VERSION } from '../src/index.js';

test('protocol package loads', () => { assert.equal(API_VERSION, 'v1'); });
