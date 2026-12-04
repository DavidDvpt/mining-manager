export const CHECKPOINT_BYTES = 64;

/** Keep at most the last CHECKPOINT_BYTES from the old checkpoint and the appended bytes. */
export function advanceCheckpoint(previous: Uint8Array, appended: Uint8Array): Uint8Array {
  if (appended.length >= CHECKPOINT_BYTES) return appended.slice(-CHECKPOINT_BYTES);

  const prior = previous.subarray(-(CHECKPOINT_BYTES - appended.length));
  const checkpoint = new Uint8Array(prior.length + appended.length);
  checkpoint.set(prior);
  checkpoint.set(appended, prior.length);
  return checkpoint;
}

