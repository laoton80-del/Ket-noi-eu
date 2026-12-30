export function trackEvent() {
  const g = globalThis as { __p2pTrack?: number };
  g.__p2pTrack = (g.__p2pTrack ?? 0) + 1;
}
