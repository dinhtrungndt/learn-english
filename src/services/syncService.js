import { API_CONFIG, AUTH_CONFIG } from '../config';
import apiClient, { decryptData } from './apiClient';

const MIGRATED_OWNER_KEY = 'le_cloud_sync_owner_v1';

const SYNCED_EXACT_KEYS = new Set([
  'le_category_order_v1',
  'le_custom_stories_v1',
  'zen_daily_quests_v1',
  'le_mistake_words_v1',
  'le_recent_added_words_v1',
]);

const SYNCED_PREFIXES = [
  'le_practice_session_v1_',
  'le_test_session_v1_',
  'le_cram_session_v1_',
  'le_skill_mistakes_v1_',
  'le_skill_custom_words_v1_',
  'le_skill_history_v1_',
  'le_skill_active_batch_v1_',
];

export const isSyncedKey = (key) => {
  if (!key) return false;
  if (SYNCED_EXACT_KEYS.has(key)) return true;
  return SYNCED_PREFIXES.some((prefix) => key.startsWith(prefix));
};

const getAuthToken = () => {
  const encryptedToken = localStorage.getItem(AUTH_CONFIG.TOKEN_KEY);
  if (!encryptedToken) return null;
  return decryptData(encryptedToken) || null;
};

const getCurrentOwner = () => {
  const encryptedUser = localStorage.getItem(AUTH_CONFIG.USER_KEY);
  if (!encryptedUser) return null;
  const u = decryptData(encryptedUser);
  return u?.username || u?.email || u?.id || null;
};

const hasAuthToken = () => Boolean(getAuthToken());

let pendingPatch = {};
let flushTimer = null;
let lastHydrateAt = 0;

/**
 * Push any queued local edits to the backend database.
 * When `keepalive` is true (tab closing / backgrounding), uses fetch keepalive
 * so mobile PWAs finish persisting even if the tab freezes immediately.
 */
export const flushPendingSync = async ({ keepalive = false } = {}) => {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  const keys = Object.keys(pendingPatch);
  const token = getAuthToken();
  if (keys.length === 0 || !token) return;

  const batch = pendingPatch;
  pendingPatch = {};

  if (keepalive && typeof fetch === 'function') {
    const body = JSON.stringify({ states: batch });
    if (body.length < 60000) {
      try {
        const res = await fetch(`${API_CONFIG.BASE_URL}/user-state`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body,
          credentials: 'include',
          keepalive: true,
        });
        if (res.ok) return;
      } catch {
        // Fall through to re-queue
      }
      pendingPatch = { ...batch, ...pendingPatch };
      return;
    }
  }

  try {
    await apiClient.put('/user-state', { states: batch });
  } catch (err) {
    // Re-queue unsent keys (don't overwrite newer values if user kept editing)
    pendingPatch = { ...batch, ...pendingPatch };
    console.warn('Đồng bộ trạng thái lên server tạm lỗi:', err?.message || err);
  }
};

const scheduleFlush = () => {
  if (!hasAuthToken()) return;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushPendingSync();
  }, 350);
};

/**
 * Write to localStorage immediately (0ms UI + offline PWA) and sync to backend DB.
 */
export const syncSetItem = (key, rawValue) => {
  const stringVal = typeof rawValue === 'string' ? rawValue : JSON.stringify(rawValue);
  try {
    localStorage.setItem(key, stringVal);
  } catch {
    // ignore storage quota errors
  }
  if (isSyncedKey(key)) {
    pendingPatch[key] = stringVal;
    scheduleFlush();
  }
};

/**
 * Remove from localStorage immediately and delete from backend DB.
 */
export const syncRemoveItem = (key) => {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
  if (isSyncedKey(key)) {
    pendingPatch[key] = null;
    scheduleFlush();
  }
};

/**
 * Pull synced user state from backend DB into localStorage.
 * - First-time migration on a device: uploads any legacy local keys missing on server without data loss.
 * - Subsequent syncs across PC / Phone: mirrors server state accurately (including deletions made on another device).
 */
export const hydrateUserStateFromServer = async ({ force = false } = {}) => {
  if (!hasAuthToken()) return false;
  const now = Date.now();
  if (!force && now - lastHydrateAt < 4000) return false;
  lastHydrateAt = now;

  // Flush any pending local edits before pulling so we never overwrite unsent writes
  if (Object.keys(pendingPatch).length > 0) {
    await flushPendingSync();
  }

  try {
    const currentOwner = getCurrentOwner();
    const lastOwner = localStorage.getItem(MIGRATED_OWNER_KEY);
    const switchedAccount = Boolean(lastOwner && currentOwner && lastOwner !== currentOwner);

    if (switchedAccount) {
      // Different account signed in without explicit logout: purge previous user's local cache first
      clearSyncedLocalState();
    }

    const res = await apiClient.get('/user-state');
    const serverStates = res?.data?.states || {};
    const serverKeys = Object.keys(serverStates);
    const alreadyMigrated = !switchedAccount && Boolean(lastOwner);

    // Collect existing local synced keys
    const localSynced = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (isSyncedKey(k)) {
        const val = localStorage.getItem(k);
        if (val !== null) localSynced[k] = val;
      }
    }

    const toUpload = {};
    Object.keys(localSynced).forEach((k) => {
      if (Object.prototype.hasOwnProperty.call(serverStates, k)) return;
      if (Object.prototype.hasOwnProperty.call(pendingPatch, k)) return;

      if (!alreadyMigrated && !switchedAccount) {
        // First-time migration: preserve legacy PC/browser data by uploading to server
        toUpload[k] = localSynced[k];
      } else {
        // Already synced previously: key missing on server means another device deleted it
        try {
          localStorage.removeItem(k);
        } catch {
          // ignore
        }
      }
    });

    // Apply server values to localStorage (skip keys that have newer pending local writes)
    serverKeys.forEach((k) => {
      if (!Object.prototype.hasOwnProperty.call(pendingPatch, k)) {
        try {
          localStorage.setItem(k, serverStates[k]);
        } catch {
          // ignore
        }
      }
    });

    if (Object.keys(toUpload).length > 0) {
      await apiClient.put('/user-state', { states: toUpload });
    }

    try {
      localStorage.setItem(MIGRATED_OWNER_KEY, currentOwner || '1');
    } catch {
      // ignore
    }

    window.dispatchEvent(new Event('le-state-synced'));
    return true;
  } catch (err) {
    console.warn('Không thể tải trạng thái đồng bộ từ server:', err?.message || err);
    return false;
  }
};

/**
 * Clear synced localStorage keys on logout so switching accounts never leaks data.
 */
export const clearSyncedLocalState = () => {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  pendingPatch = {};
  const toRemove = [MIGRATED_OWNER_KEY];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (isSyncedKey(k)) toRemove.push(k);
  }
  toRemove.forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      // ignore
    }
  });
};

// Flush pending writes when switching tabs/closing PWA; re-hydrate when returning to app
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    flushPendingSync({ keepalive: true });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushPendingSync({ keepalive: true });
    } else if (document.visibilityState === 'visible' && hasAuthToken()) {
      hydrateUserStateFromServer();
    }
  });
}
