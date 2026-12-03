import test from 'node:test';
import assert from 'node:assert/strict';
import { stitchWindow, type WindowSegment } from '../../../src/main/audio/windowRecording';

const RATE = 16000;

/** A capture-style WAV (16 kHz mono 16-bit) whose every sample equals `value`. */
function wav(seconds: number, value: number): Buffer {
  const samples = Math.round(seconds * RATE);
  const b = Buffer.alloc(44 + samples * 2);
  b.write('RIFF', 0, 'ascii');
  b.writeUInt32LE(36 + samples * 2, 4);
  b.write('WAVE', 8, 'ascii');
  b.write('fmt ', 12, 'ascii');
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24);
  b.writeUInt32LE(RATE * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36, 'ascii');
  b.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) b.writeInt16LE(value, 44 + i * 2);
  return b;
}

const seg = (startedAt: number, seconds: number, value: number, transcript = `t${value}`): WindowSegment => ({
  startedAt,
  wav: wav(seconds, value),
  transcript,
});

test('trims the first and last segment to the window and concatenates in order', () => {
  const out = stitchWindow([seg(0, 10, 1), seg(10_000, 10, 2)], 4_000, 13_000);
  assert.ok(out);
  assert.equal(out.durationSeconds, 9);
  assert.equal(out.startedAt, 4_000);
  assert.equal(out.wav.readUInt32LE(40), 9 * RATE * 2, 'data size header matches body');
  assert.equal(out.wav.readInt16LE(44), 1);
  assert.equal(out.wav.readInt16LE(44 + (6 * RATE - 1) * 2), 1, 'last sample of segment 1');
  assert.equal(out.wav.readInt16LE(44 + 6 * RATE * 2), 2, 'first sample of segment 2');
  assert.match(out.transcript, /t1[\s\S]*t2/);
});

test('skips a gap between segments instead of padding it with silence', () => {
  const out = stitchWindow([seg(0, 5, 1), seg(3_600_000, 5, 2)], 0, 3_605_000);
  assert.ok(out);
  assert.equal(out.durationSeconds, 10);
});

test('returns null when no audio falls inside the window', () => {
  assert.equal(stitchWindow([seg(0, 5, 1)], 6_000, 9_000), null);
  assert.equal(stitchWindow([], 0, 1_000), null);
});

test('ignores a segment whose WAV is not the capture format', () => {
  const bad = { startedAt: 0, wav: Buffer.from('not a wav'), transcript: 'x' };
  const out = stitchWindow([bad, seg(5_000, 5, 3)], 0, 10_000);
  assert.ok(out);
  assert.equal(out.durationSeconds, 5);
  assert.equal(out.startedAt, 5_000);
  assert.doesNotMatch(out.transcript, /\bx\b/);
});
