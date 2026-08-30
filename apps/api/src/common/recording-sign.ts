import { createHmac, timingSafeEqual } from 'node:crypto';

function secret(): string {
  return process.env.JWT_SECRET ?? process.env.SESSION_SECRET ?? 'dev-recording-sign';
}

export function signRecording(id: string, expiresMs: number): string {
  return createHmac('sha256', secret()).update(`${id}:${expiresMs}`).digest('hex');
}

export function verifyRecordingSignature(id: string, expiresMs: number, sig: string): boolean {
  if (!sig || !Number.isFinite(expiresMs) || expiresMs < Date.now()) return false;
  const expected = signRecording(id, expiresMs);
  try {
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(sig, 'hex');
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/** Minimal silent WAV (8 kHz mono PCM) for demo playback when file missing. */
export function silentWav(durationSec = 1): Buffer {
  const sampleRate = 8000;
  const numSamples = sampleRate * durationSec;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  return buf;
}
