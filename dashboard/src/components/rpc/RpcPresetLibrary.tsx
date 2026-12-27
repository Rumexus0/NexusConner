'use client';

import { useState } from 'react';
import { BookmarkPlus, Copy, Trash2 } from 'lucide-react';
import {
  RPC_PRESET_CATEGORIES,
  getActivityHeaderLabel,
  type RpcPresetCategory,
  type RpcPresetConfig,
  type RpcSystemPreset,
  type RpcUserPreset,
} from '@/lib/rpc/types';

interface RpcPresetLibraryProps {
  systemPresets: readonly RpcSystemPreset[];
  userPresets: RpcUserPreset[];
  loading: boolean;
  authenticated: boolean;
  onApplyPreset: (name: string, config: RpcPresetConfig) => void;
  onCloneToAccount: (name: string, category: RpcPresetCategory, config: RpcPresetConfig) => void;
  onSaveCurrentAsPreset: (name: string, category: RpcPresetCategory) => void;
  onRequestDeletePreset: (preset: RpcUserPreset) => void;
}

export function RpcPresetLibrary({
  systemPresets,
  userPresets,
  loading,
  authenticated,
  onApplyPreset,
  onCloneToAccount,
  onSaveCurrentAsPreset,
  onRequestDeletePreset,
}: RpcPresetLibraryProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | RpcPresetCategory>('All');
  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetCategory, setNewPresetCategory] = useState<RpcPresetCategory>('Custom');

  const filteredSystem =
    selectedCategory === 'All'
      ? systemPresets
      : systemPresets.filter((p) => p.category === selectedCategory);

  const filteredUser =
    selectedCategory === 'All'
      ? userPresets
      : userPresets.filter((p) => p.category === selectedCategory);

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#10151c] p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-white">Hazır Şablonlar ve Kişisel Presetler</h2>
          <p className="text-xs text-slate-400">
            Şablonu editöre uygula, hesabına kopyala veya kendi ayarını yeni preset olarak kaydet.
          </p>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5">
        {(['All', ...RPC_PRESET_CATEGORIES] as const).map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setSelectedCategory(category)}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
              selectedCategory === category
                ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                : 'border-white/[0.08] bg-[#0c1118] text-slate-400 hover:text-white'
            }`}
          >
            {category === 'All' ? 'Tümü' : category}
          </button>
        ))}
      </div>

      {/* Save current config as preset */}
      <form
        className="grid grid-cols-1 sm:grid-cols-[1fr_170px_auto] gap-2.5 rounded-xl border border-white/[0.07] bg-[#0c1118] p-3"
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = newPresetName.trim();
          if (!trimmed) return;
          onSaveCurrentAsPreset(trimmed, newPresetCategory);
          setNewPresetName('');
        }}
      >
        <input
          type="text"
          maxLength={60}
          value={newPresetName}
          onChange={(e) => setNewPresetName(e.target.value)}
          placeholder="Mevcut ayarı yeni şablon olarak kaydet..."
          className="rounded-lg border border-white/[0.08] bg-[#10151c] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/60"
        />
        <select
          value={newPresetCategory}
          onChange={(e) => setNewPresetCategory(e.target.value as RpcPresetCategory)}
          aria-label="Şablon kategorisi"
          className="rounded-lg border border-white/[0.08] bg-[#10151c] px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-sky-400/60"
        >
          {RPC_PRESET_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
        >
          <BookmarkPlus className="h-3.5 w-3.5" /> Kaydet
        </button>
      </form>

      {/* User Presets */}
      <div className="space-y-2.5">
        <div className="text-xs font-semibold text-slate-200">
          Benim Şablonlarım ({filteredUser.length})
        </div>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {[1, 2].map((i) => (
              <div key={i} className="h-20 rounded-xl border border-white/[0.06] bg-[#0c1118] animate-pulse" />
            ))}
          </div>
        ) : filteredUser.length === 0 ? (
          <p className="text-xs text-slate-500">
            {authenticated
              ? 'Bu kategoride henüz kişisel şablonunuz yok.'
              : 'Kişisel şablonlarınızı görmek için Discord ile giriş yapın.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {filteredUser.map((preset) => (
              <div
                key={preset.id}
                className="rounded-xl border border-white/[0.08] bg-[#0c1118] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{preset.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {preset.category} • {getActivityHeaderLabel(preset.config.activityType)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRequestDeletePreset(preset)}
                    aria-label={`${preset.name} şablonunu sil`}
                    className="text-slate-500 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onApplyPreset(preset.name, preset.config)}
                  className="w-full rounded-lg border border-white/10 bg-[#141a23] py-1.5 text-[11px] font-medium text-slate-200 hover:border-sky-400/50 hover:text-white transition-colors cursor-pointer"
                >
                  Editöre Uygula
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* System Presets */}
      <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
        <div className="text-xs font-semibold text-slate-200">
          Hazır Katalog ({filteredSystem.length})
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {filteredSystem.map((preset) => (
            <div
              key={preset.id}
              className="rounded-xl border border-white/[0.07] bg-[#0c1118] p-3.5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1">
                <span className="inline-block rounded bg-sky-500/10 border border-sky-400/20 px-1.5 py-0.5 text-[10px] font-medium text-sky-300">
                  {preset.category}
                </span>
                <div className="text-xs font-semibold text-white">{preset.name}</div>
                <p className="text-[11px] text-slate-400 leading-snug">{preset.description}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onApplyPreset(preset.name, preset.config)}
                  className="flex-1 rounded-lg border border-white/10 bg-[#141a23] py-1.5 text-[11px] font-medium text-slate-200 hover:border-sky-400/40 hover:text-white transition-colors cursor-pointer"
                >
                  Uygula
                </button>
                <button
                  type="button"
                  onClick={() => onCloneToAccount(preset.name, preset.category, preset.config)}
                  aria-label={`${preset.name} şablonunu hesaba kopyala`}
                  title="Hesabıma kopyala"
                  className="rounded-lg border border-white/10 bg-[#141a23] p-1.5 text-slate-300 hover:border-emerald-400/50 hover:text-emerald-300 transition-colors cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
