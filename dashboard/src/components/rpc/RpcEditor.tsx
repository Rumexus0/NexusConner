'use client';

import { Clock, ExternalLink, Plus, Trash2, Type } from 'lucide-react';
import {
  RPC_ACTIVITY_TYPES,
  type RpcProfileInput,
  type RpcTimerMode,
} from '@/lib/rpc/types';
import { RpcImageField } from './RpcImageManager';

interface RpcEditorProps {
  profile: RpcProfileInput;
  authenticated: boolean;
  onChange: (next: RpcProfileInput) => void;
  onRequireLogin: () => void;
  onNotify: (payload: { title: string; description: string; type: 'success' | 'error' | 'info' }) => void;
}

const inputClass =
  'w-full rounded-lg border border-white/[0.08] bg-[#0c1118] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/60 transition-colors';

export function RpcEditor({
  profile,
  authenticated,
  onChange,
  onRequireLogin,
  onNotify,
}: RpcEditorProps) {
  const update = <K extends keyof RpcProfileInput>(key: K, value: RpcProfileInput[K]) => {
    onChange({ ...profile, [key]: value });
  };

  const activeTypeMeta = RPC_ACTIVITY_TYPES.find((t) => t.value === profile.activityType);

  return (
    <div className="space-y-4">
      {/* Basic Info & Activity Type */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#10151c] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-sky-500/10 border border-sky-400/20 flex items-center justify-center">
              <Type className="h-4 w-4 text-sky-300" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Temel Bilgiler</h2>
              <p className="text-[11px] text-slate-400">Etkinlik türü, başlık ve satır içerikleri</p>
            </div>
          </div>
          <a
            href="https://discord.com/developers/applications"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:text-sky-200"
          >
            Developer Portal <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-300">Etkinlik Türü</span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {RPC_ACTIVITY_TYPES.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => update('activityType', item.value)}
                className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  profile.activityType === item.value
                    ? 'border-sky-400/60 bg-sky-500/15 text-white'
                    : 'border-white/[0.07] bg-[#0c1118] text-slate-400 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          {activeTypeMeta?.note && (
            <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-400/20 rounded-lg px-3 py-2">
              {activeTypeMeta.note}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="rpc-name" className="text-xs font-medium text-slate-300">
                Etkinlik Adı <span className="text-rose-400">*</span>
              </label>
              <span className="text-[10px] text-slate-500 tabular-nums">{profile.name.length}/128</span>
            </div>
            <input
              id="rpc-name"
              maxLength={128}
              value={profile.name}
              onChange={(e) => update('name', e.target.value)}
              placeholder="Örn: Visual Studio Code"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="rpc-app-id" className="block text-xs font-medium text-slate-300 mb-1">
              Application ID (opsiyonel)
            </label>
            <input
              id="rpc-app-id"
              maxLength={20}
              value={profile.applicationId}
              onChange={(e) => update('applicationId', e.target.value.replace(/[^\d]/g, ''))}
              placeholder="17-20 haneli Snowflake ID"
              className={inputClass}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="rpc-details" className="text-xs font-medium text-slate-300">
                Details (1. satır)
              </label>
              <span className="text-[10px] text-slate-500 tabular-nums">{profile.details.length}/128</span>
            </div>
            <input
              id="rpc-details"
              maxLength={128}
              value={profile.details}
              onChange={(e) => update('details', e.target.value)}
              placeholder="Proje veya oyun detayı"
              className={inputClass}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="rpc-state" className="text-xs font-medium text-slate-300">
                State (2. satır)
              </label>
              <span className="text-[10px] text-slate-500 tabular-nums">{profile.state.length}/128</span>
            </div>
            <input
              id="rpc-state"
              maxLength={128}
              value={profile.state}
              onChange={(e) => update('state', e.target.value)}
              placeholder="Durum veya lobi bilgisi"
              className={inputClass}
            />
          </div>
        </div>

        {/* Party */}
        <div className="rounded-xl border border-white/[0.07] bg-[#0c1118] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-white">Kişi Sayısı (Party)</div>
              <div className="text-[11px] text-slate-500">İkinci satırın yanında (3/5) şeklinde görünür.</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={profile.party.enabled}
              onClick={() => update('party', { ...profile.party, enabled: !profile.party.enabled })}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                profile.party.enabled ? 'bg-sky-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  profile.party.enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
          {profile.party.enabled && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Mevcut</label>
                <input
                  type="number"
                  min={1}
                  max={profile.party.max}
                  value={profile.party.size}
                  onChange={(e) =>
                    update('party', { ...profile.party, size: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Maksimum</label>
                <input
                  type="number"
                  min={1}
                  max={9999}
                  value={profile.party.max}
                  onChange={(e) =>
                    update('party', { ...profile.party, max: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Timestamps */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#10151c] p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-emerald-500/10 border border-emerald-400/20 flex items-center justify-center">
            <Clock className="h-4 w-4 text-emerald-300" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Zamanlayıcı (Timestamps)</h2>
            <p className="text-[11px] text-slate-400">Geçen süre veya geri sayım davranışı</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(
            [
              ['none', 'Gizli'],
              ['elapsed', 'Geçen Süre'],
              ['custom_elapsed', 'Özel Başlangıç'],
              ['countdown', 'Geri Sayım'],
            ] as [RpcTimerMode, string][]
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => update('timestamps', { ...profile.timestamps, mode })}
              className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                profile.timestamps.mode === mode
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/[0.07] bg-[#0c1118] text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {profile.timestamps.mode === 'custom_elapsed' && (
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Saat</label>
              <input
                type="number"
                min={0}
                max={9999}
                value={profile.timestamps.customHours}
                onChange={(e) =>
                  update('timestamps', {
                    ...profile.timestamps,
                    customHours: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Dakika</label>
              <input
                type="number"
                min={0}
                max={59}
                value={profile.timestamps.customMinutes}
                onChange={(e) =>
                  update('timestamps', {
                    ...profile.timestamps,
                    customMinutes: Math.min(59, Math.max(0, Number(e.target.value) || 0)),
                  })
                }
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Saniye</label>
              <input
                type="number"
                min={0}
                max={59}
                value={profile.timestamps.customSeconds}
                onChange={(e) =>
                  update('timestamps', {
                    ...profile.timestamps,
                    customSeconds: Math.min(59, Math.max(0, Number(e.target.value) || 0)),
                  })
                }
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>
        )}

        {profile.timestamps.mode === 'countdown' && (
          <div className="max-w-[200px]">
            <label className="block text-[11px] text-slate-400 mb-1">Geri sayım (dakika)</label>
            <input
              type="number"
              min={1}
              max={10080}
              value={profile.timestamps.countdownMinutes}
              onChange={(e) =>
                update('timestamps', {
                  ...profile.timestamps,
                  countdownMinutes: Math.max(1, Number(e.target.value) || 1),
                })
              }
              className={`${inputClass} tabular-nums`}
            />
          </div>
        )}
      </section>

      {/* Images */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#10151c] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-white">Görseller</h2>
        <div className="grid grid-cols-1 gap-3">
          <RpcImageField
            label="Large Image"
            value={profile.largeImage}
            textValue={profile.largeImageText}
            textLabel="Large Image Hover Yazısı"
            authenticated={authenticated}
            onRequireLogin={onRequireLogin}
            onChangeImage={(val) => update('largeImage', val)}
            onChangeText={(val) => update('largeImageText', val)}
            onNotify={onNotify}
          />
          <RpcImageField
            label="Small Image"
            value={profile.smallImage}
            textValue={profile.smallImageText}
            textLabel="Small Image Hover Yazısı"
            authenticated={authenticated}
            onRequireLogin={onRequireLogin}
            onChangeImage={(val) => update('smallImage', val)}
            onChangeText={(val) => update('smallImageText', val)}
            onNotify={onNotify}
          />
        </div>
      </section>

      {/* Buttons */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#10151c] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Butonlar ({profile.buttons.length}/2)
            </h2>
            <p className="text-[11px] text-slate-400">Discord en fazla 2 adet HTTP(S) buton destekler.</p>
          </div>
          <button
            type="button"
            disabled={profile.buttons.length >= 2}
            onClick={() =>
              update('buttons', [
                ...profile.buttons,
                { label: 'Siteyi Aç', url: 'https://discord.com' },
              ])
            }
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0c1118] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Buton Ekle
          </button>
        </div>

        {profile.buttons.map((btn, idx) => (
          <div key={idx} className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2">
            <input
              type="text"
              maxLength={32}
              value={btn.label}
              onChange={(e) => {
                const next = profile.buttons.map((item, i) =>
                  i === idx ? { ...item, label: e.target.value } : item
                );
                update('buttons', next);
              }}
              placeholder="Buton etiketi"
              className={inputClass}
            />
            <input
              type="url"
              maxLength={512}
              value={btn.url}
              onChange={(e) => {
                const next = profile.buttons.map((item, i) =>
                  i === idx ? { ...item, url: e.target.value } : item
                );
                update('buttons', next);
              }}
              placeholder="https://..."
              className={inputClass}
            />
            <button
              type="button"
              onClick={() =>
                update(
                  'buttons',
                  profile.buttons.filter((_, i) => i !== idx)
                )
              }
              aria-label={`Buton ${idx + 1} sil`}
              className="rounded-lg border border-white/[0.08] bg-[#0c1118] p-2 text-slate-400 hover:text-rose-300 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
