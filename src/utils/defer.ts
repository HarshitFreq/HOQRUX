/**
 * Defers non-urgent work until after the next animation frame paints
 * so screen transitions and tab switches stay smooth.
 */
export function runAfterNextFrame(task: () => void): () => void {
  let timerId: ReturnType<typeof setTimeout> | null = null;
  const rafId = requestAnimationFrame(() => {
    timerId = setTimeout(task, 0);
  });
  return () => {
    cancelAnimationFrame(rafId);
    if (timerId !== null) clearTimeout(timerId);
  };
}
