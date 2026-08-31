import { BadRequestException } from '@nestjs/common';
import { join, resolve } from 'node:path';

const RECORDING_ID_RE = /^c[a-z0-9]{20,32}$/i;

/** Validate recording id (cuid) before use in filesystem paths. */
export function assertRecordingId(id: string): string {
  if (!RECORDING_ID_RE.test(id)) {
    throw new BadRequestException({ code: 'INVALID_ID', message: 'Invalid recording id' });
  }
  return id;
}

/** Directory containing demo recording files for a validated id. */
export function demoRecordingDir(root: string): string {
  return join(resolve(root), 'demo');
}

/** File name for a validated recording id (no path separators). */
export function demoRecordingFileName(recordingId: string): string {
  const safeId = assertRecordingId(recordingId);
  return `${safeId}.wav`;
}
