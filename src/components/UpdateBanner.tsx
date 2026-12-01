import { Download, Sparkles, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { APP_META } from '../types/attendly';
import { playSound, triggerSparkleFX } from '../utils/fx';

const REPO_API =
  'https://api.github.com/repos/sharma-pushpendra/attendly/releases/latest';

interface ReleaseInfo {
  version: string;
  notes: string;
  downloadUrl: string;
}

function isNewerVersion(latest: string, current: string): boolean {
  const a = latest.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const b = current.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff > 0) return true;
    if (diff < 0) return false;
  }
  return false;
}

export const UpdateBanner: React.FC = () => {
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const controller = new AbortController();
    fetch(REPO_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !data.tag_name) return;
        const latestVer = String(data.tag_name).replace(/^v/i, '');
        if (!isNewerVersion(latestVer, APP_META.version)) return;

        const apkAsset = Array.isArray(data.assets)
          ? data.assets.find(
              (asset: { name?: string; browser_download_url?: string }) =>
                typeof asset.name === 'string' && asset.name.endsWith('.apk')
            )
          : null;

        setRelease({
          version: latestVer,
          notes: typeof data.body === 'string' ? data.body.trim() : '',
          downloadUrl: apkAsset?.browser_download_url || data.html_url,
        });
      })
      .catch(() => {
        // Offline or private repo — stay silent
      });

    return () => controller.abort();
  }, []);

  if (!release || dismissed) return null;

  return (
    <div className="mb-4 p-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-900/25 border border-white/15 animate-fade-slide-up">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4 text-amber-300" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold tracking-tight">
              Attendly v{release.version} Available!
            </p>
            <p className="text-[11px] text-indigo-100 mt-0.5 line-clamp-2">
              {release.notes || 'New improvements & fixes ready. Your data stays 100% safe.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            playSound('tap');
            setDismissed(true);
          }}
          className="p-1 rounded-lg text-indigo-200 hover:bg-white/10"
          aria-label="Dismiss update"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <a
        href={release.downloadUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => triggerSparkleFX(e, 'Downloading Update ✨')}
        className="tactile-btn mt-3 w-full py-2 px-3 rounded-xl bg-white text-[#1E2A5E] text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
      >
        <Download className="w-3.5 h-3.5" />
        Update Now (1-Tap, Data Safe)
      </a>
    </div>
  );
};