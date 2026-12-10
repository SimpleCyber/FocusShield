// Extension Bridge — communicates with the FocusShield extension via window.postMessage

export interface FocusSession {
  active: boolean;
  paused: boolean;
  startTime: number | null;
  endTime: number | null;
  duration: number;
  timeLeft: number;
  type: 'focus' | 'break';
}

/**
 * Check if the FocusShield extension is reachable.
 * With the postMessage bridge, we'll assume it's available if window exists,
 * but actual availability is determined by timeout on requests.
 */
export function isExtensionAvailable(): boolean {
  if (typeof window === "undefined") return false;
  return document.documentElement.getAttribute("data-focusshield-installed") === "true";
}

/**
 * Actively detect if the FocusShield Chrome extension is installed on this browser.
 * Checks DOM attribute first (instant), then falls back to postMessage ping.
 */
export function detectExtension(timeoutMs = 500): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }

    if (document.documentElement.getAttribute("data-focusshield-installed") === "true") {
      resolve(true);
      return;
    }

    let settled = false;
    const listener = (event: MessageEvent) => {
      if (event.source !== window) return;
      if (event.data && event.data.type === "FOCUS_SHIELD_PONG") {
        settled = true;
        window.removeEventListener("message", listener);
        resolve(true);
      }
    };

    window.addEventListener("message", listener);
    window.postMessage({ type: "FOCUS_SHIELD_PING" }, "*");

    setTimeout(() => {
      if (!settled) {
        window.removeEventListener("message", listener);
        resolve(document.documentElement.getAttribute("data-focusshield-installed") === "true");
      }
    }, timeoutMs);
  });
}

/**
 * Read data from the extension's chrome.storage.local.
 * @param keys - Array of keys to read, or null for all data.
 */
export function getData(keys: string[] | null = null): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("No window"));
      return;
    }
    
    const actionType = "GET_DATA_" + Date.now() + Math.random();
    
    const listener = (event: MessageEvent) => {
      if (event.source !== window) return;
      if (event.data && event.data.type === "FOCUS_SHIELD_SYNC_RESPONSE" && event.data.actionType === actionType) {
        window.removeEventListener("message", listener);
        if (event.data.error) {
          reject(new Error(event.data.error));
        } else if (event.data.response) {
          resolve(event.data.response);
        } else {
          reject(new Error("No response from extension"));
        }
      }
    };
    
    window.addEventListener("message", listener);
    window.postMessage({ 
      type: "FOCUS_SHIELD_SYNC", 
      actionType,
      payload: { action: "getData", keys } 
    }, "*");
    
    // Timeout after 5 seconds (increased from 1s for better reliability in dev)
    setTimeout(() => {
      window.removeEventListener("message", listener);
      reject(new Error("Extension not available or timed out"));
    }, 5000);
  });
}

/**
 * Write data to the extension's chrome.storage.local.
 * @param data - Key-value pairs to store.
 */
export function setData(data: Record<string, unknown>): Promise<{ success: boolean }> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("No window"));
      return;
    }

    const actionType = "SET_DATA_" + Date.now() + Math.random();

    const listener = (event: MessageEvent) => {
      if (event.source !== window) return;
      if (event.data && event.data.type === "FOCUS_SHIELD_SYNC_RESPONSE" && event.data.actionType === actionType) {
        window.removeEventListener("message", listener);
        if (event.data.error) {
          reject(new Error(event.data.error));
        } else if (event.data.response) {
          resolve(event.data.response as { success: boolean });
        } else {
          reject(new Error("No response from extension"));
        }
      }
    };
    
    window.addEventListener("message", listener);
    window.postMessage({ 
      type: "FOCUS_SHIELD_SYNC", 
      actionType,
      payload: { action: "setData", data } 
    }, "*");
    
    // Timeout after 5 seconds
    setTimeout(() => {
      window.removeEventListener("message", listener);
      reject(new Error("Extension not available or timed out"));
    }, 5000);
  });
}

/**
 * Start a focus session.
 */
export function startFocus(duration: number): Promise<void> {
  return new Promise((resolve) => {
    const actionType = "START_FOCUS_" + Date.now() + Math.random();
    const listener = (event: MessageEvent) => {
      if (event.source !== window) return;
      if (event.data?.type === "FOCUS_SHIELD_SYNC_RESPONSE" && event.data.actionType === actionType) {
        window.removeEventListener("message", listener);
        resolve();
      }
    };
    window.addEventListener("message", listener);
    window.postMessage({ type: "FOCUS_SHIELD_SYNC", actionType, payload: { action: "START_FOCUS", duration } }, "*");
    setTimeout(() => { window.removeEventListener("message", listener); resolve(); }, 3000);
  });
}

export function pauseFocus(): Promise<void> {
  return new Promise((resolve) => {
    const actionType = "PAUSE_FOCUS_" + Date.now() + Math.random();
    const listener = (event: MessageEvent) => {
      if (event.source !== window) return;
      if (event.data?.type === "FOCUS_SHIELD_SYNC_RESPONSE" && event.data.actionType === actionType) {
        window.removeEventListener("message", listener);
        resolve();
      }
    };
    window.addEventListener("message", listener);
    window.postMessage({ type: "FOCUS_SHIELD_SYNC", actionType, payload: { action: "PAUSE_FOCUS" } }, "*");
    setTimeout(() => { window.removeEventListener("message", listener); resolve(); }, 3000);
  });
}

export function resetFocus(): Promise<void> {
  return new Promise((resolve) => {
    const actionType = "RESET_FOCUS_" + Date.now() + Math.random();
    const listener = (event: MessageEvent) => {
      if (event.source !== window) return;
      if (event.data?.type === "FOCUS_SHIELD_SYNC_RESPONSE" && event.data.actionType === actionType) {
        window.removeEventListener("message", listener);
        resolve();
      }
    };
    window.addEventListener("message", listener);
    window.postMessage({ type: "FOCUS_SHIELD_SYNC", actionType, payload: { action: "RESET_FOCUS" } }, "*");
    setTimeout(() => { window.removeEventListener("message", listener); resolve(); }, 3000);
  });
}

/**
 * Read the current focusSession from the extension for real-time sync.
 */
export async function getFocusSession(): Promise<FocusSession | null> {
  try {
    const data = await getData(["focusSession"]);
    return (data.focusSession as FocusSession) || null;
  } catch {
    return null;
  }
}

export function checkIncognitoStatus(): Promise<boolean> {
  return new Promise((resolve) => {
    const actionType = "CHECK_INCOGNITO_" + Date.now();
    const listener = (event: MessageEvent) => {
      if (event.source !== window) return;
      if (event.data && event.data.type === "FOCUS_SHIELD_SYNC_RESPONSE" && event.data.actionType === actionType) {
        window.removeEventListener("message", listener);
        resolve(event.data.response?.isAllowed || false);
      }
    };
    window.addEventListener("message", listener);
    window.postMessage({ type: "FOCUS_SHIELD_SYNC", actionType, payload: { action: "CHECK_INCOGNITO" } }, "*");
    setTimeout(() => { window.removeEventListener("message", listener); resolve(false); }, 2000);
  });
}

export function openExtensionSettings(): void {
  window.postMessage({ 
    type: "FOCUS_SHIELD_SYNC", 
    payload: { action: "OPEN_EXT_SETTINGS" } 
  }, "*");
}

export function flushTracking(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve();
      return;
    }
    const actionType = "FLUSH_TRACKING_" + Date.now() + Math.random();
    const listener = (event: MessageEvent) => {
      if (event.source !== window) return;
      if (event.data?.type === "FOCUS_SHIELD_SYNC_RESPONSE" && event.data.actionType === actionType) {
        window.removeEventListener("message", listener);
        resolve();
      }
    };
    window.addEventListener("message", listener);
    window.postMessage({ type: "FOCUS_SHIELD_SYNC", actionType, payload: { action: "FLUSH_TRACKING" } }, "*");
    setTimeout(() => { window.removeEventListener("message", listener); resolve(); }, 1500);
  });
}

export interface ChecklistItem {
  id: string;
  text: string;
}

export interface CustomBlockPage {
  mode: 'default' | 'custom';
  imageUrl: string;
  header: string;
  subtitle: string;
  checklist: ChecklistItem[];
  version: number;
}

// Default values matching options.js
export const DEFAULTS = {
  blockedSites: ["youtube.com/shorts", "instagram.com/reels"],
  blockedCategories: [] as string[],
  blockedKeywords: [] as string[],
  focusDuration: 25 * 60,
  focusWhitelist: [] as string[],
  focusSession: {
    active: false,
    paused: false,
    startTime: null,
    endTime: null,
    duration: 25 * 60,
    timeLeft: 25 * 60,
    type: 'focus'
  } as FocusSession,
  isBlockingEnabled: true,
  isWhitelistMode: false,
  usageLimits: [] as { domain: string; limitMinutes: number }[],
  schedule: {
    enabled: false,
    intervals: [{ id: "1", start: "09:00", end: "17:00" }],
    days: ["Mon", "Tue", "Wed", "Thu", "Fri"],
  },
  passwordProtection: {
    enabled: false,
    passwordHash: "",
    lockUntil: null as number | null,
  },
  customBlockPage: {
    mode: 'default' as 'default' | 'custom',
    imageUrl: '',
    header: '',
    subtitle: '',
    checklist: [] as ChecklistItem[],
    version: 0,
  } as CustomBlockPage,
  duration: 60,
};

export const ADULT_KEYWORDS = [
  "porn", "pron", "sexvideo", "sexvideos", "xxx", "adult", "sex",
  "pornhub", "xvideos", "xnxx", "redtube", "youporn", "tube8",
  "spankbang", "xhamster", "brazzers", "naughtyamerica",
  "p0rn", "pr0n", "xxxvideo", "sex-video", "sex-videos",
  "free-sex-videos", "bestpornsite", "nsfw", "onlyfans",
];

export const MODAL_CATEGORIES = [
  { name: "Adult", id: "adult", icon: "fa-ban", color: "#ef4444", sites: ["pornhub.com", "xvideos.com", "xnxx.com"] },
  { name: "Social", id: "social", icon: "fa-comments", color: "#8b5cf6", sites: ["facebook.com", "instagram.com", "x.com", "tiktok.com", "snapchat.com"] },
  { name: "News", id: "news", icon: "fa-newspaper", color: "#64748b", sites: ["cnn.com", "foxnews.com", "nytimes.com", "bbc.com", "buzzfeed.com"] },
  { name: "Sports", id: "sports", icon: "fa-basketball-ball", color: "#f97316", sites: ["espn.com", "nba.com", "nfl.com", "skysports.com"] },
  { name: "Shopping", id: "shopping", icon: "fa-shopping-cart", color: "#3b82f6", sites: ["amazon.com", "ebay.com", "walmart.com", "target.com", "aliexpress.com"] },
];

export const SUGGESTED_SITES = [
  { name: "youtube.com", icon: "youtube.com" },
  { name: "netflix.com", icon: "netflix.com" },
  { name: "facebook.com", icon: "facebook.com" },
  { name: "instagram.com", icon: "instagram.com" },
  { name: "x.com", icon: "x.com" },
  { name: "reddit.com", icon: "reddit.com" },
  { name: "tiktok.com", icon: "tiktok.com" },
  { name: "amazon.com", icon: "amazon.com" },
  { name: "snapchat.com", icon: "snapchat.com" },
  { name: "pinterest.com", icon: "pinterest.com" },
  { name: "twitch.tv", icon: "twitch.tv" },
  { name: "discord.com", icon: "discord.com" },
  { name: "linkedin.com", icon: "linkedin.com" },
  { name: "whatsapp.com", icon: "whatsapp.com" },
  { name: "telegram.org", icon: "telegram.org" },
  { name: "spotify.com", icon: "spotify.com" },
  { name: "hulu.com", icon: "hulu.com" },
  { name: "disneyplus.com", icon: "disneyplus.com" },
  { name: "hbomax.com", icon: "hbomax.com" },
  { name: "primevideo.com", icon: "primevideo.com" },
  { name: "tumblr.com", icon: "tumblr.com" },
  { name: "9gag.com", icon: "9gag.com" },
  { name: "imgur.com", icon: "imgur.com" },
  { name: "quora.com", icon: "quora.com" },
  { name: "medium.com", icon: "medium.com" },
  { name: "buzzfeed.com", icon: "buzzfeed.com" },
  { name: "dailymotion.com", icon: "dailymotion.com" },
  { name: "twitch.tv", icon: "twitch.tv" },
  { name: "roblox.com", icon: "roblox.com" },
  { name: "store.steampowered.com", icon: "store.steampowered.com" },
];

export const FREE_LIMIT = 3;
