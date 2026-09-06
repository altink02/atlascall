-- Index for recording retention purge worker
CREATE INDEX IF NOT EXISTS "CallRecording_retainedUntil_idx" ON "CallRecording"("retainedUntil");
