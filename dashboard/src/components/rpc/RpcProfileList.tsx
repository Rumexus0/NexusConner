'use client';

import { CheckCircle2, Plus, Power, Trash2 } from 'lucide-react';
import { getActivityHeaderLabel, type RpcProfile } from '@/lib/rpc/types';

interface RpcProfileListProps {
  profiles: RpcProfile[];
  selectedId: number | null;
  loading: boolean;
  authenticated: boolean;
  onSelect: (profile: RpcProfile) => void;
  onNew: () => void;
  onToggleActive: (profile: RpcProfile) => void;
  onRequestDelete: (profile: RpcProfile) => void;
}

export function RpcProfileList({
  profiles,
  selectedId,
  loading,
  authenticated,
  onSelect,
  onNew,
  onToggleActive,
  onRequestDelete,
}: RpcProfileListProps) {
  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#10151c] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-white">Kayıtlı RPC Profilleri</h2>
          <p className="text-[11px] text-slate-400">
            {authenticated
              ? `${profiles.length} profil kayıtlı`
              : 'Profil kaydetmek için Discord ile giriş yapın'}
          </p>
        </div>
        <button
          type="button"
          onClick={onNew}
          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> Yeni Profil
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-xl border border-white/[0.06] bg-[#0c1118] animate-pulse" />
          ))}
        </div>
      ) : profiles.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/[0.1] bg-[#0c1118] px-4 py-5 text-center text-xs text-slate-400">
          {authenticated
            ? 'Henüz kayıtlı RPC profiliniz yok. Editörden ilk profilinizi oluşturup kaydedebilirsiniz.'
            : 'Misafir modunda editörü ve önizlemeyi deneyebilirsiniz. Kaydetmek için giriş yapın.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {profiles.map((profile) => {
            const isSelected = selectedId === profile.id;
            return (
              <div
                key={profile.id}
                className={`rounded-xl border p-3 transition-colors flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'border-sky-400/60 bg-sky-500/10'
                    : 'border-white/[0.07] bg-[#0c1118] hover:border-white/20'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(profile)}
                  className="text-left space-y-0.5 cursor-pointer min-w-0"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-white truncate flex-1">
                      {profile.name}
                    </span>
                    {profile.isActive && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300 shrink-0">
                        <CheckCircle2 className="h-2.5 w-2.5" /> Seçili
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {getActivityHeaderLabel(profile.activityType)}
                    {profile.details ? ` • ${profile.details}` : ''}
                  </div>
                </button>

                <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-white/[0.05]">
                  <button
                    type="button"
                    onClick={() => onToggleActive(profile)}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium border transition-colors cursor-pointer ${
                      profile.isActive
                        ? 'border-amber-400/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                        : 'border-white/10 bg-[#141a23] text-slate-300 hover:text-white'
                    }`}
                  >
                    <Power className="h-3 w-3" />
                    {profile.isActive ? 'Pasif yap' : 'Seçili yap'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestDelete(profile)}
                    aria-label={`${profile.name} profilini sil`}
                    className="rounded-md border border-white/10 bg-[#141a23] p-1 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
