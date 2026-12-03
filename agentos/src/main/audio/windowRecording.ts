// Turns a time window of continuous-capture segments into one standalone meeting recording.
// Pure (no electron/fs) so it can be unit-tested; the IPC handler does the I/O.

const SAMPLE_RATE = 16000;
const BYTES_PER_SAMPLE = 2;
const WAV_HEADER_BYTES = 44;

export interface WindowSegment {
  /** Wall-clock start of the segment, unix ms. */
  startedAt: number;
  wav: Buffer;
  transcript: string;
}

export interface StitchedWindow {
  wav: Buffer;
  transcript: string;
  /** Wall-clock time of the first included sample, unix ms. */
  startedAt: number;
  durationSeconds: number;
}

/** PCM body of a capture-segment WAV (16 kHz mono 16-bit, as written by encodePcmAsWav), or null if not that format. */
function segmentPcm(wav: Buffer): Buffer | null {
  if (wav.length < WAV_HEADER_BYTES) return null;
  if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') return null;
  if (wav.toString('ascii', 36, 40) !== 'data') return null;
  const pcm = wav.readUInt16LE(20) === 1;
  const mono = wav.readUInt16LE(22) === 1;
  if (!pcm || !mono || wav.readUInt32LE(24) !== SAMPLE_RATE || wav.readUInt16LE(34) !== 16) return null;
  const dataBytes = Math.min(wav.readUInt32LE(40), wav.length - WAV_HEADER_BYTES);
  return wav.subarray(WAV_HEADER_BYTES, WAV_HEADER_BYTES + dataBytes - (dataBytes % BYTES_PER_SAMPLE));
}

function wavHeader(dataBytes: number): Buffer {
  const h = Buffer.alloc(WAV_HEADER_BYTES);
  h.write('RIFF', 0, 'ascii');
  h.writeUInt32LE(36 + dataBytes, 4);
  h.write('WAVE', 8, 'ascii');
  h.write('fmt ', 12, 'ascii');
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(SAMPLE_RATE, 24);
  h.writeUInt32LE(SAMPLE_RATE * BYTES_PER_SAMPLE, 28);
  h.writeUInt16LE(BYTES_PER_SAMPLE, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36, 'ascii');
  h.writeUInt32LE(dataBytes, 40);
  return h;
}

/** Same layout get_window_transcript returns: a timestamp header per segment, oldest first. */
export function mergeWindowTranscript(segments: Array<{ startedAt: number; transcript: string }>): string {
  return segments
    .map((s) => `\n[${new Date(s.startedAt).toISOString()}]\n${s.transcript}`)
    .join('')
    .trim();
}

/**
 * Concatenates the audio of `segments` (oldest first) trimmed to [from, to]. Gaps between segments
 * (capture off, app closed, a dropped segment) are skipped, not filled with silence — so the result
 * is the audio that exists, and its duration can be shorter than the window. The transcript covers
 * each overlapping segment whole, since transcripts carry no per-word timing to trim by.
 * Returns null when no audio falls inside the window.
 */
export function stitchWindow(segments: WindowSegment[], from: number, to: number): StitchedWindow | null {
  const parts: Buffer[] = [];
  const used: WindowSegment[] = [];
  let startedAt: number | null = null;
  for (const seg of segments) {
    const pcm = segmentPcm(seg.wav);
    if (!pcm) continue;
    const total = pcm.length / BYTES_PER_SAMPLE;
    const startSample = Math.max(0, Math.round(((from - seg.startedAt) / 1000) * SAMPLE_RATE));
    const endSample = Math.min(total, Math.round(((to - seg.startedAt) / 1000) * SAMPLE_RATE));
    if (endSample <= startSample) continue;
    parts.push(pcm.subarray(startSample * BYTES_PER_SAMPLE, endSample * BYTES_PER_SAMPLE));
    used.push(seg);
    startedAt ??= seg.startedAt + (startSample / SAMPLE_RATE) * 1000;
  }
  if (parts.length === 0 || startedAt === null) return null;
  const data = Buffer.concat(parts);
  return {
    wav: Buffer.concat([wavHeader(data.length), data]),
    transcript: mergeWindowTranscript(used),
    startedAt,
    durationSeconds: data.length / BYTES_PER_SAMPLE / SAMPLE_RATE,
  };
}
