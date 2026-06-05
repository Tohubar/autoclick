// background/keep-alive.js — Prevent service worker termination during agent tasks
// Chrome MV3 kills service workers after ~30s of inactivity. This keeps it alive.

let keepAliveInterval = null;

export function startKeepAlive() {
  if (keepAliveInterval) return;

  // Create an alarm that fires every 25 seconds
  chrome.alarms.create('autoclick-keepalive', { periodInMinutes: 0.4 });

  // Also use setInterval as backup
  keepAliveInterval = setInterval(() => {
    // Ping to keep alive — chrome.runtime.getPlatformInfo is lightweight
    chrome.runtime.getPlatformInfo(() => {});
  }, 20000);

  console.log('[AutoClick] Keep-alive started');
}

export function stopKeepAlive() {
  if (keepAliveInterval) {
    clearInterval(keepAliveInterval);
    keepAliveInterval = null;
  }
  chrome.alarms.clear('autoclick-keepalive');
  console.log('[AutoClick] Keep-alive stopped');
}

// Handle alarm
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'autoclick-keepalive') {
    // Just running this callback keeps the SW alive
  }
});
