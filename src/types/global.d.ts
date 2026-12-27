declare global {
  var __nsfwRecentlyUsed: Set<string> | undefined;
  var __nsfwCaches: Record<string, string[]> | undefined;
  var __nsfwGifCaches: Record<string, string[]> | undefined;
  var __nsfwFetchRunning: boolean | undefined;
  var afkUsers: Map<string, any> | undefined;
  var afkTimers: Map<string, any> | undefined;
}

export {};
