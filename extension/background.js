chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    chrome.tabs.create({
      url: "https://focusshield.vercel.app/dashboard",
    });
  }
});

// Proxy for website dashboard
// Message handler for both internal (content script bridge) and external
const handleMessage = function (request, sender, sendResponse) {
  if (request.action === "getData") {
    chrome.storage.local.get(request.keys || null, (result) => {
      sendResponse(result);
    });
    return true;
  } else if (request.action === "setData") {
    chrome.storage.local.set(request.data, () => {
      sendResponse({ success: true });
    });
    return true;
  } else if (request.action === "syncAuth") {
    // Website user logged in — store auth info
    chrome.storage.local.set({ authUser: request.user }, () => {
      sendResponse({ success: true });
    });
    return true;
  } else if (request.action === "signOut") {
    // Website user signed out — clear auth info
    chrome.storage.local.remove("authUser", () => {
      sendResponse({ success: true });
    });
    return true;
  } else if (request.action === "REFRESH_FROM_CLOUD") {
    refreshFromCloud()
      .then((result) => {
        sendResponse(result);
      })
      .catch(() => {
        sendResponse({ success: false });
      });
    return true;
  } else if (request.action === "START_FOCUS") {
    startFocusMode(request.duration);
    sendResponse({ success: true });
    return true;
  } else if (request.action === "PAUSE_FOCUS") {
    pauseFocusMode();
    sendResponse({ success: true });
    return true;
  } else if (request.action === "RESET_FOCUS") {
    resetFocusMode();
    sendResponse({ success: true });
    return true;
  } else if (request.action === "CHECK_INCOGNITO") {
    chrome.extension.isAllowedIncognitoAccess((isAllowed) => {
      sendResponse({ isAllowed });
    });
    return true;
  } else if (request.action === "OPEN_EXT_SETTINGS") {
    chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` });
    sendResponse({ success: true });
    return true;
  } else if (request.action === "FLUSH_TRACKING") {
    hydrateTrackingState()
      .then(() => commitTime())
      .then(() => sendResponse({ success: true }))
      .catch(() => sendResponse({ success: false }));
    return true;
  } else if (request.action === "MUTE_TAB") {
    if (sender && sender.tab && sender.tab.id) {
      chrome.tabs.update(sender.tab.id, { muted: !!request.muted }, () => {
        if (chrome.runtime.lastError) {
          sendResponse({ success: false });
        } else {
          sendResponse({ success: true });
        }
      });
      return true;
    }
    sendResponse({ success: false });
    return true;
  }
};

chrome.runtime.onMessageExternal.addListener(handleMessage);
chrome.runtime.onMessage.addListener(handleMessage);

// ============================================================================
// MV3 Timestamp-Based Delta Time Tracking (Hydration-Safe)
// ============================================================================
let activeDomain = null;
let activeTabId = null;
let startTime = null;
let isIdle = false;
let hydrationPromise = null;

// 5 minutes idle threshold so passive reading / video watching is tracked accurately
chrome.idle.setDetectionInterval(300);

function getTodayKey(offsetDays = 0) {
  const d = new Date();
  if (offsetDays) d.setDate(d.getDate() - offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `insights_${year}-${month}-${day}`;
}

function getStatsKey(offsetDays = 0) {
  const d = new Date();
  if (offsetDays) d.setDate(d.getDate() - offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `stats_${year}-${month}-${day}`;
}

function extractDomain(urlStr) {
  try {
    const url = new URL(urlStr);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.hostname.replace(/^www\./, "");
  } catch (e) {
    return null;
  }
}

async function saveTrackingState() {
  await chrome.storage.local.set({
    _trackingState: { activeTabId, activeDomain, startTime, isIdle },
  });
}

function hydrateTrackingState() {
  if (!hydrationPromise) {
    hydrationPromise = chrome.storage.local
      .get(["_trackingState"])
      .then(async (result) => {
        const state = result._trackingState;
        if (state) {
          activeTabId = state.activeTabId || null;
          activeDomain = state.activeDomain || null;
          startTime = state.startTime || null;
          isIdle = !!state.isIdle;
        }
        // If we don't have an activeDomain yet, query the current active tab
        if (!activeDomain && !isIdle) {
          try {
            const [tab] = await chrome.tabs.query({
              active: true,
              lastFocusedWindow: true,
            });
            if (tab && tab.url) {
              activeTabId = tab.id;
              activeDomain = extractDomain(tab.url);
              startTime = startTime || Date.now();
              await saveTrackingState();
            }
          } catch (e) {
            // ignore
          }
        }
      });
  }
  return hydrationPromise;
}

// Hydrate immediately on worker startup
hydrateTrackingState();

const MAX_IDLE_CAP_SECS = 300;

async function commitTime() {
  if (!activeDomain || !startTime || isIdle) return;

  const now = Date.now();
  let elapsedSecs = Math.floor((now - startTime) / 1000);
  if (elapsedSecs < 1) return;

  // Cap single interval at idle detection limit to prevent sleep/crash inflation
  elapsedSecs = Math.min(elapsedSecs, MAX_IDLE_CAP_SECS);

  const key = getTodayKey();
  const data = await chrome.storage.local.get([key]);
  const dayData = data[key] || {};
  dayData[activeDomain] = (dayData[activeDomain] || 0) + elapsedSecs;
  await chrome.storage.local.set({ [key]: dayData });

  startTime = now;
  await saveTrackingState();
}

async function handleTabSwitch(explicitTabId = null) {
  await hydrateTrackingState();
  await commitTime();

  try {
    let tab = null;
    if (explicitTabId) {
      tab = await chrome.tabs.get(explicitTabId);
    } else {
      const [queried] = await chrome.tabs.query({
        active: true,
        lastFocusedWindow: true,
      });
      tab = queried;
    }

    if (tab && tab.url) {
      activeTabId = tab.id;
      activeDomain = extractDomain(tab.url);
      startTime = activeDomain ? Date.now() : null;
    } else {
      activeTabId = null;
      activeDomain = null;
      startTime = null;
    }
  } catch (e) {
    activeTabId = null;
    activeDomain = null;
    startTime = null;
  }

  await saveTrackingState();
}

// Listeners for active tab changes (top-level synchronous registration)
chrome.tabs.onActivated.addListener((activeInfo) => {
  handleTabSwitch(activeInfo.tabId);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (tab.active && changeInfo.url) {
    handleTabSwitch(tabId);
  }
});

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  await hydrateTrackingState();
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    await commitTime();
    activeTabId = null;
    activeDomain = null;
    startTime = null;
    await saveTrackingState();
  } else {
    try {
      const [tab] = await chrome.tabs.query({ active: true, windowId });
      await handleTabSwitch(tab ? tab.id : null);
    } catch (e) {
      await handleTabSwitch();
    }
  }
});

chrome.idle.onStateChanged.addListener(async (newState) => {
  await hydrateTrackingState();
  if (newState === "active") {
    isIdle = false;
    startTime = Date.now();
    await handleTabSwitch();
  } else {
    await commitTime();
    isIdle = true;
    startTime = null;
    await saveTrackingState();
  }
});

// MV3-safe periodic alarm (1 minute minimum in packed extensions)
chrome.alarms.create("saveTimeAlarm", { periodInMinutes: 1 });
chrome.alarms.create("cloudSyncAlarm", { periodInMinutes: 1 });

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "saveTimeAlarm") {
    await hydrateTrackingState();
    if (!activeDomain && !isIdle) {
      await handleTabSwitch();
    } else {
      await commitTime();
    }
  }
  if (alarm.name === "cloudSyncAlarm") {
    await refreshFromCloud();
    await syncInsightsToCloud();
  }
});

async function syncInsightsToCloud() {
  try {
    const authRes = await chrome.storage.local.get(["authUser"]);
    const uid = authRes.authUser?.uid;
    if (!uid) return;

    const insightKeys = [];
    const statsKeys = [];
    for (let i = 0; i < 30; i++) {
      insightKeys.push(getTodayKey(i));
      statsKeys.push(getStatsKey(i));
    }

    const allData = await chrome.storage.local.get([...insightKeys, ...statsKeys]);
    const insightsData = {};
    const statsData = {};

    insightKeys.forEach((k) => {
      if (allData[k] && Object.keys(allData[k]).length > 0) {
        insightsData[k] = allData[k];
      }
    });
    statsKeys.forEach((k) => {
      if (allData[k]) {
        statsData[k] = allData[k];
      }
    });

    if (
      Object.keys(insightsData).length === 0 &&
      Object.keys(statsData).length === 0
    ) {
      return;
    }

    await fetch("https://focusshield.vercel.app/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid, insightsData, statsData }),
    });
  } catch (err) {
    console.error("Insights Cloud Sync Failed:", err);
  }
}

// Broadcast changes to Website Dashboard
let cloudSyncTimeout = null;
let insightsSyncTimeout = null;

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;

  const changedKeys = Object.keys(changes);
  const hasInsightsChange = changedKeys.some(
    (k) => k.startsWith("insights_") || k.startsWith("stats_")
  );

  // Relevant keys for the dashboard
  const syncKeys = [
    "blockedSites",
    "blockedCategories",
    "blockedKeywords",
    "usageLimits",
    "isBlockingEnabled",
    "isWhitelistMode",
    "focusWhitelist",
    "focusSession",
    "settings",
    "duration",
    "customBlockPage",
    "ext_blockSites",
    "ext_focusMode",
    "ext_insights",
  ];
  const hasSyncChange = changedKeys.some((key) => syncKeys.includes(key));

  if (hasSyncChange || hasInsightsChange) {
    chrome.storage.local.get([...syncKeys, "authUser"], (data) => {
      const uid = data.authUser?.uid;

      // 1. Sync to Website Tabs (Local)
      chrome.tabs.query(
        { url: ["*://localhost/*", "*://focusshield.vercel.app/*"] },
        (tabs) => {
          tabs.forEach((tab) => {
            chrome.scripting
              .executeScript({
                target: { tabId: tab.id },
                func: (payload) => {
                  window.postMessage(
                    { type: "FOCUS_SHIELD_EXT_UPDATE", payload },
                    "*",
                  );
                },
                args: [hasSyncChange ? data : {}],
              })
              .catch(() => {});
          });
        },
      );

      // 2. Sync config to Firestore (Cloud) via Next.js API
      if (uid && hasSyncChange) {
        const config = {};
        syncKeys.forEach((k) => {
          if (data[k] !== undefined) config[k] = data[k];
        });

        if (cloudSyncTimeout) clearTimeout(cloudSyncTimeout);
        cloudSyncTimeout = setTimeout(() => {
          fetch("https://focusshield.vercel.app/api/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ uid, config }),
          })
            .then((r) => r.json())
            .then((res) => console.log("Cloud Sync Success:", res))
            .catch((err) => console.error("Cloud Sync Failed:", err));
        }, 2000);
      }

      // 3. Debounced Insights/Stats sync to Firestore
      if (uid && hasInsightsChange) {
        if (insightsSyncTimeout) clearTimeout(insightsSyncTimeout);
        insightsSyncTimeout = setTimeout(() => {
          syncInsightsToCloud();
        }, 5000);
      }
    });
  }
});

// Fetch latest config from Firestore via the website's sync API
async function refreshFromCloud() {
  try {
    const data = await chrome.storage.local.get(["authUser"]);
    const uid = data.authUser?.uid;
    if (!uid) return { success: false, reason: "no_user" };

    const response = await fetch(
      `https://focusshield.vercel.app/api/sync?uid=${encodeURIComponent(uid)}`,
    );
    if (!response.ok) return { success: false, reason: "api_error" };

    const result = await response.json();
    if (!result.config) return { success: false, reason: "no_config" };

    const config = result.config;
    const syncKeys = [
      "blockedSites",
      "blockedCategories",
      "blockedKeywords",
      "usageLimits",
      "isBlockingEnabled",
      "isWhitelistMode",
      "focusWhitelist",
      "focusSession",
      "settings",
      "schedule",
      "duration",
      "customBlockPage",
    ];

    const toStore = {};
    syncKeys.forEach((key) => {
      if (config[key] !== undefined) {
        // Don't overwrite focusSession here — handle it separately below
        if (key === "focusSession") return;
        toStore[key] = config[key];
      }
    });

    // Only sync focusSession from cloud if NO local session is actively running
    const localData = await chrome.storage.local.get(["focusSession"]);
    const localSession = localData.focusSession;
    if (
      config.focusSession !== undefined &&
      (!localSession || !localSession.active)
    ) {
      toStore.focusSession = config.focusSession;
    }

    if (Object.keys(toStore).length > 0) {
      await chrome.storage.local.set(toStore);
      console.log(
        "Cloud Sync: Updated local storage from Firestore",
        Object.keys(toStore),
      );
    }

    return { success: true };
  } catch (err) {
    console.error("Cloud Sync: Refresh failed", err);
    return { success: false, reason: err.message };
  }
}

// Focus Mode Logic
let focusInterval = null;

async function startFocusMode(duration) {
  const session = {
    active: true,
    paused: false,
    startTime: Date.now(),
    endTime: Date.now() + duration * 1000,
    duration: duration,
    timeLeft: duration,
    type: "focus",
  };

  await chrome.storage.local.set({ focusSession: session });
  startFocusInterval();
}

async function pauseFocusMode() {
  const data = await chrome.storage.local.get(["focusSession"]);
  if (data.focusSession && data.focusSession.active) {
    const session = data.focusSession;
    session.paused = !session.paused;
    if (session.paused) {
      stopFocusInterval();
    } else {
      session.endTime = Date.now() + session.timeLeft * 1000;
      startFocusInterval();
    }
    await chrome.storage.local.set({ focusSession: session });
  }
}

async function resetFocusMode() {
  stopFocusInterval();
  const data = await chrome.storage.local.get(["focusSession"]);
  const duration = data.focusSession?.duration || 25 * 60;
  const session = {
    active: false,
    paused: false,
    startTime: null,
    endTime: null,
    duration: duration,
    timeLeft: duration,
    type: "focus",
  };
  await chrome.storage.local.set({ focusSession: session });
  chrome.action.setBadgeText({ text: "" });
}

function startFocusInterval() {
  if (focusInterval) clearInterval(focusInterval);
  focusInterval = setInterval(async () => {
    const data = await chrome.storage.local.get(["focusSession"]);
    const session = data.focusSession;

    if (!session || !session.active || session.paused) {
      stopFocusInterval();
      return;
    }

    const now = Date.now();
    const timeLeft = Math.max(0, Math.round((session.endTime - now) / 1000));

    if (timeLeft !== session.timeLeft) {
      session.timeLeft = timeLeft;
      await chrome.storage.local.set({ focusSession: session });

      // Update Badge
      const mins = Math.ceil(timeLeft / 60);
      chrome.action.setBadgeText({ text: timeLeft > 0 ? `${mins}m` : "Done" });
      chrome.action.setBadgeBackgroundColor({
        color: timeLeft > 0 ? "#6366f1" : "#10b981",
      });
    }

    if (timeLeft <= 0) {
      stopFocusInterval();
      chrome.notifications.create({
        type: "basic",
        iconUrl: "icon.png",
        title: "Focus Session Complete!",
        message: "Time to take a break.",
      });
    }
  }, 1000);
}

function stopFocusInterval() {
  if (focusInterval) {
    clearInterval(focusInterval);
    focusInterval = null;
  }
}

// Initialize timer on load if session is active
chrome.storage.local.get(["focusSession"], (data) => {
  if (
    data.focusSession &&
    data.focusSession.active &&
    !data.focusSession.paused
  ) {
    startFocusInterval();
  }
});
