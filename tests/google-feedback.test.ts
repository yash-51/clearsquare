import assert from 'node:assert/strict';
import test from 'node:test';
import {
  googleConnectionFeedback,
  googleFailureDetails,
} from '../src/features/maps/google-feedback';
import { GoogleConnectionError } from '../src/features/maps/google-session';

test('Google access rejection is distinct from quota and transport failures', () => {
  const denied = googleConnectionFeedback(new GoogleConnectionError('denied', 403));
  assert.match(denied, /Google denied satellite access/);
  assert.match(denied, /not the app’s daily request allowance/);
  assert.match(googleConnectionFeedback(new GoogleConnectionError('quota', 429)), /usage limit/);
  assert.match(googleConnectionFeedback(new GoogleConnectionError('unavailable')), /connection/);
  assert.match(googleConnectionFeedback(new GoogleConnectionError('invalid_response')), /coverage/);
});

test('feedback and diagnostics never expose arbitrary upstream error contents', () => {
  const secret = 'private-key-and-session';
  const raw = new Error(`https://tile.googleapis.com/?key=${secret}`);
  assert.doesNotMatch(googleConnectionFeedback(raw), new RegExp(secret));
  assert.deepEqual(googleFailureDetails(raw), { code: 'unavailable', httpStatus: undefined });
  assert.deepEqual(googleFailureDetails(new GoogleConnectionError('denied', 403)), {
    code: 'denied',
    httpStatus: 403,
  });
});
