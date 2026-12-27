'use client';

import { useEffect, useMemo, useState } from 'react';
import { Gamepad2, Monitor, Smartphone } from 'lucide-react';
import { getActivityHeaderLabel, type RpcProfileInput } from '@/lib/rpc/types';
import { resolveRpcTimestamps } from '@/lib/rpc/timestamps';

interface RpcLivePreviewProps {
  profile: RpcProfileInput;
  displayName: string;
  username: string;
  avatarUrl: string;
  isSelectedInWeb: boolean;
}

function isRenderableImage(value: string): boolean {
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) || /^\/uploads\/rpc\//.test(trimmed);
}

function isSafeExternalLink(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

export function RpcLivePreview({
  profile,
  displayName,
  username,
  avatarUrl,
  isSelectedInWeb,
}: RpcLivePreviewProps) {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [sessionStartMs] = useState<number>(() => Date.now());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const timer = useMemo(
    () => resolveRpcTimestamps(profile.timestamps, nowMs, sessionStartMs),
    [profile.timestamps, nowMs, sessionStartMs]
  );

  const headerText = getActivityHeaderLabel(profile.activityType);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">Canlı Önizleme</h2>
          <p className="text-[11px] text-slate-400">
            {isSelectedInWeb ? 'Web’de seçili konfigürasyon' : 'Düzenlenen taslak'}
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#10151c] p-1 gap-1">
          <button
            type="button"
            onClick={() => setDevice('desktop')}
            aria-pressed={device === 'desktop'}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              device === 'desktop'
                ? 'bg-sky-500/20 text-sky-200 border border-sky-400/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" /> Masaüstü
          </button>
          <button
            type="button"
            onClick={() => setDevice('mobile')}
            aria-pressed={device === 'mobile'}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              device === 'mobile'
                ? 'bg-sky-500/20 text-sky-200 border border-sky-400/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" /> Mobil
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-[#0c1118] p-5 flex justify-center">
        <div
          className={`w-full rounded-2xl bg-[#111214] border border-white/[0.06] overflow-hidden shadow-2xl transition-all ${
            device === 'mobile' ? 'max-w-[300px]' : 'max-w-[380px]'
          }`}
        >
          <div className="h-24 bg-[#1e2633]" />

          <div className="px-4 pb-4">
            <div className="relative -mt-11 mb-3 h-20 w-20">
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-20 w-20 rounded-full object-cover border-[5px] border-[#111214] bg-[#1e1f22]"
              />
              <span
                className="absolute bottom-1 right-1 h-4 w-4 rounded-full bg-[#23a55a] border-[3px] border-[#111214]"
                aria-hidden="true"
              />
            </div>

            <div className="text-lg font-bold text-white leading-tight truncate">{displayName}</div>
            <div className="text-xs text-[#b5bac1] mb-4 truncate">{username}</div>

            <div className="rounded-xl bg-[#1a1b1e] border border-white/[0.05] p-3.5 space-y-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#dbdee1]">
                <span>{headerText}</span>
                {profile.activityType === 'custom' && (
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-200 font-normal">
                    Önizleme
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                <div className="relative h-16 w-16 shrink-0">
                  {isRenderableImage(profile.largeImage) ? (
                    <img
                      src={profile.largeImage}
                      alt={profile.largeImageText || profile.name}
                      title={profile.largeImageText || undefined}
                      className="h-full w-full rounded-lg object-cover bg-[#232428]"
                    />
                  ) : (
                    <div
                      title={profile.largeImageText || undefined}
                      className="h-full w-full rounded-lg bg-[#232428] flex items-center justify-center"
                    >
                      <Gamepad2 className="h-7 w-7 text-sky-300" />
                    </div>
                  )}

                  {profile.smallImage.trim() && (
                    <div
                      title={profile.smallImageText || undefined}
                      className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-[#1a1b1e] p-[2px]"
                    >
                      {isRenderableImage(profile.smallImage) ? (
                        <img
                          src={profile.smallImage}
                          alt={profile.smallImageText || ''}
                          className="h-full w-full rounded-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full rounded-full bg-[#2b2d31]" />
                      )}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-[14px] font-bold text-[#f2f3f5] truncate leading-tight">
                    {profile.name || 'Etkinlik Adı'}
                  </div>
                  {profile.details.trim() && (
                    <div className="text-[12px] text-[#dbdee1] truncate">{profile.details}</div>
                  )}
                  {(profile.state.trim() || profile.party.enabled) && (
                    <div className="text-[12px] text-[#dbdee1] truncate">
                      {profile.state}
                      {profile.party.enabled && profile.party.max > 0
                        ? ` (${Math.max(1, Math.min(profile.party.size, profile.party.max))}/${profile.party.max})`
                        : ''}
                    </div>
                  )}
                  {timer.displayText && (
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#57f287] tabular-nums pt-0.5">
                      <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
                      <span>{timer.displayText}</span>
                    </div>
                  )}
                </div>
              </div>

              {profile.buttons.length > 0 && (
                <div className="space-y-1.5 pt-0.5">
                  {profile.buttons.slice(0, 2).map((btn, idx) => (
                    <a
                      key={idx}
                      href={isSafeExternalLink(btn.url) ? btn.url : '#'}
                      target={isSafeExternalLink(btn.url) ? '_blank' : undefined}
                      rel="noreferrer"
                      className="block w-full text-center py-1.5 rounded-md bg-[#2b2d31] hover:bg-[#35373c] text-xs font-medium text-[#f2f3f5] transition-colors truncate px-3"
                    >
                      {btn.label || 'Buton'}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <p className="text-[11px] text-slate-400 leading-relaxed">
        Bu önizleme temsilidir; gerçek Discord istemcisinde cihaz, tema, GIF desteği ve
        desteklenen etkinlik türüne göre farklılık gösterebilir.
      </p>
    </div>
  );
}
