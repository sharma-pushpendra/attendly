import { Download, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { APP_META } from '../types/attendly';
import { playSound, triggerHaptic } from '../utils/fx';

interface ReleaseInfo {
  tag: string;
  version: string;
  downloadUrl: string;
}

const REPO_API =
  'https://api.github.com/repos/sharma-pushpendra/attendly/releases/latest';

function isNewerVersion(remote: string, local: string): boolean {
  const r = remote.replace(/^v/i, '').split('.').map(Number);
  const l = local.replace(/^v/i, '').split('.').map(Number);
  for (let i = 0; i < Math.max(r.length, l.length); i++) {
    const rv = r[i] || 0;
    const lv = l[i] || 0;
    if (rv > lv) return true;
    if (rv < lv) return false;
  }
  return false;
}

export const UpdateBanner: React.FC = () => {
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(REPO_API, { headers: { Accept: 'application/vnd.github+json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json?.tag_name) return;
        const version = String(json.tag_name).replace(/^v/i, '');
        if (!isNewerVersion(version, APP_META.version)) return;

        const apkAsset = Array.isArray(json.assets)
          ? json.assets.find((a: { name?: string }) =>
              String(a?.name || '').toLowerCase().endsWith('.apk')
            )
          : null;

        const downloadUrl =
          apkAsset?.browser_download_url ||
          json.html_url ||
          'https://github.com/sharma-pushpendra/attendly/releases/latest';

        setRelease({ tag: String(json.tag_name), version, downloadUrl });
      })
      .catch(() => {
        // Offline-first: ignore silently when offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!release || dismissed) return null;

  return (
    <div className="rounded-2xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-xs animate-fade-slide-up">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
          Update available · v{release.version}
        </p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <a
          href={release.downloadUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            playSound('pop');
            triggerHaptic(10);
          }}
          className="tactile-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-xl accent-bg text-[11px] font-semibold"
        >
          <Download className="w-3 h-3" />
          Update
        </a>
        <button
          type="button"
          onClick={() => {
            playSound('tap');
            setDismissed(true);
          }}
          className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          aria-label="Dismiss update"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
