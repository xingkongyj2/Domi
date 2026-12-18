export function desktopShowsOtherServer(): boolean {
  return typeof window !== "undefined" && window.ogb?.app?.ownPage === false;
}

export function useOtherServerName(enabled = true): string | null {
  const other = enabled && desktopShowsOtherServer();
  return other ? window.location.host : null;
}
