import { useState, useEffect, useCallback } from 'react';

export const DEV_MODE_STORAGE_KEY = 'dg_dev_mode';
export const DEV_MODE_EVENT = 'dg:dev-mode-change';
export const DEFAULT_DEV_PASSWORD = 'dev2026';

/**
 * Checks if Developer Mode is currently active in the client environment.
 */
export function isDevModeEnabled(): boolean {
  if (typeof window === 'undefined') return false;

  // 1. Vite environment variable override (if enabled in .env)
  if (import.meta.env.VITE_ENABLE_QUESTION_GENERATOR === 'true') {
    return true;
  }

  // 2. URL Query Param (?dev=true or ?dev_qgen=true)
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('dev') === 'true' || params.get('dev_qgen') === 'true') {
      return true;
    }
  } catch {
    // Ignore URL parsing errors
  }

  // 3. LocalStorage persistence
  try {
    return localStorage.getItem(DEV_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Sets developer mode state and notifies all subscribers across the application.
 */
export function setDevMode(enabled: boolean): void {
  if (typeof window === 'undefined') return;

  try {
    if (enabled) {
      localStorage.setItem(DEV_MODE_STORAGE_KEY, 'true');
    } else {
      localStorage.removeItem(DEV_MODE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or access issues
  }

  window.dispatchEvent(
    new CustomEvent(DEV_MODE_EVENT, {
      detail: { enabled },
    })
  );
}

/**
 * Verifies developer passcode.
 */
export function verifyDevPassword(candidate: string): boolean {
  const targetPassword = import.meta.env.VITE_DEV_PASSWORD || DEFAULT_DEV_PASSWORD;
  return candidate.trim() === targetPassword.trim();
}

/**
 * React hook to reactively subscribe to Developer Mode state changes.
 */
export function useDevMode(): {
  isDevMode: boolean;
  enableDevMode: () => void;
  disableDevMode: () => void;
  toggleDevMode: () => void;
} {
  const [isDevMode, setIsDevMode] = useState<boolean>(() => isDevModeEnabled());

  useEffect(() => {
    const handleDevModeChange = (e: any) => {
      const enabled = typeof e.detail?.enabled === 'boolean' ? e.detail.enabled : isDevModeEnabled();
      setIsDevMode(enabled);
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === DEV_MODE_STORAGE_KEY) {
        setIsDevMode(e.newValue === 'true');
      }
    };

    window.addEventListener(DEV_MODE_EVENT, handleDevModeChange);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener(DEV_MODE_EVENT, handleDevModeChange);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const enableDevMode = useCallback(() => setDevMode(true), []);
  const disableDevMode = useCallback(() => setDevMode(false), []);
  const toggleDevMode = useCallback(() => setDevMode(!isDevMode), [isDevMode]);

  return { isDevMode, enableDevMode, disableDevMode, toggleDevMode };
}
