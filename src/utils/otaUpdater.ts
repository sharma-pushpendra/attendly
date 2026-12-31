import { APP_META } from '../types/attendly';

interface CapacitorBundleInfo {
  id: string;
  version: string;
  status?: string;
}

interface CapacitorUpdaterPlugin {
  notifyAppReady: () => Promise<unknown>;
  download: (options: { url: string; version: string }) => Promise<CapacitorBundleInfo>;
  next: (options: { id: string }) => Promise<unknown>;
  set: (options: { id: string }) => Promise<unknown>;
  current?: () => Promise<{ bundle?: CapacitorBundleInfo; native?: string }>;
}

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      CapacitorUpdater?: CapacitorUpdaterPlugin;
    };
  };
}

export interface OtaUpdateState {
  status: 'idle' | 'checking' | 'downloading' | 'ready' | 'applying';
  version?: string;
  bundleId?: string;
}

const OTA_RELEASE_API =
  'https://api.github.com/repos/sharma-pushpendra/attendly/releases/tags/ota-latest';
const APPLIED_BUILD_KEY = 'attendly_ota_applied_build_v1';
const OTA_EVENT = 'attendly:ota-state';

let currentOtaState: OtaUpdateState = { status: 'idle' };
let initialized = false;

function getUpdaterPlugin(): CapacitorUpdaterPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as CapacitorWindow).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.CapacitorUpdater ?? null;
}

export function isNativeOtaSupported(): boolean {
  return getUpdaterPlugin() !== null;
}

export function getCurrentBuildId(): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const baked = env?.VITE_OTA_BUILD_ID?.trim();
  if (baked) return baked;
  return APP_META.version;
}

function setOtaState(next: OtaUpdateState): void {
  currentOtaState = next;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<OtaUpdateState>(OTA_EVENT, { detail: next }));
  }
}

export function getOtaState(): OtaUpdateState {
  return currentOtaState;
}

export function subscribeOtaState(cb: (state: OtaUpdateState) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: Event) => {
    const custom = e as CustomEvent<OtaUpdateState>;
    if (custom.detail) cb(custom.detail);
  };
  window.addEventListener(OTA_EVENT, handler);
  return () => window.removeEventListener(OTA_EVENT, handler);
}

/**
 * Initializes self-hosted GitHub OTA updates inside the Capacitor Android APK.
 * 1) Calls notifyAppReady() immediately so Capgo confirms this bundle booted cleanly.
 * 2) Silently checks the `ota-latest` GitHub Release when online.
 * 3) Downloads `attendly-web-bundle.zip` in the background and queues it for next launch.
 */
export async function initOtaUpdater(): Promise<void> {
  if (initialized) return;
  initialized = true;

  const plugin = getUpdaterPlugin();
  if (!plugin) return;

  try {
    await plugin.notifyAppReady();
  } catch {
    // Ignore if already notified or running in web preview
  }

  const currentBuild = getCurrentBuildId();
  try {
    window.localStorage.setItem(APPLIED_BUILD_KEY, currentBuild);
  } catch {
    // Ignore storage quota errors
  }

  // Slight delay so initial screen renders instantly with zero contention
  window.setTimeout(() => {
    void checkForOtaUpdate();
  }, 2500);
}

export async function checkForOtaUpdate(): Promise<void> {
  const plugin = getUpdaterPlugin();
  if (!plugin) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  if (currentOtaState.status === 'downloading' || currentOtaState.status === 'ready') {
    return;
  }

  setOtaState({ status: 'checking' });

  try {
    const res = await fetch(OTA_RELEASE_API, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
    });
    if (!res.ok) {
      setOtaState({ status: 'idle' });
      return;
    }

    const release = (await res.json()) as {
      name?: string;
      assets?: Array<{ name?: string; browser_download_url?: string }>;
    };

    const remoteBuild = String(release.name || '').trim();
    const currentBuild = getCurrentBuildId();

    if (!remoteBuild || remoteBuild === currentBuild) {
      setOtaState({ status: 'idle' });
      return;
    }

    const bundleAsset = Array.isArray(release.assets)
      ? release.assets.find(
          (a) => String(a?.name || '').toLowerCase() === 'attendly-web-bundle.zip'
        )
      : undefined;

    if (!bundleAsset?.browser_download_url) {
      setOtaState({ status: 'idle' });
      return;
    }

    setOtaState({ status: 'downloading', version: remoteBuild });

    const downloaded = await plugin.download({
      url: bundleAsset.browser_download_url,
      version: remoteBuild,
    });

    if (!downloaded?.id) {
      setOtaState({ status: 'idle' });
      return;
    }

    // Queue for automatic activation on next app launch
    try {
      await plugin.next({ id: downloaded.id });
    } catch {
      // Even if next() isn't needed, set() on button tap still activates it
    }

    setOtaState({
      status: 'ready',
      version: remoteBuild,
      bundleId: downloaded.id,
    });
  } catch {
    // Offline-first: never disturb the user on network errors
    setOtaState({ status: 'idle' });
  }
}

export async function applyOtaUpdateNow(): Promise<boolean> {
  const plugin = getUpdaterPlugin();
  const bundleId = currentOtaState.bundleId;
  if (!plugin || !bundleId) return false;

  setOtaState({ ...currentOtaState, status: 'applying' });
  try {
    await plugin.set({ id: bundleId });
    return true;
  } catch {
    setOtaState({ ...currentOtaState, status: 'ready' });
    return false;
  }
}
