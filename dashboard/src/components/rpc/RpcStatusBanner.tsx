'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, ExternalLink, Info, ShieldCheck } from 'lucide-react';
import type { RpcStatusResponse } from '@/lib/rpc/types';

interface RpcStatusBannerProps {
  status: RpcStatusResponse | null;
  loading: boolean;
}

export function RpcStatusBanner({ status, loading }: RpcStatusBannerProps) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && expanded) setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/[0.08] bg-[#10151c] p-4 animate-pulse">
        <div className="h-4 w-56 rounded bg-white/[0.08] mb-2" />
        <div className="h-3 w-full max-w-xl rounded bg-white/[0.05]" />
      </div>
    );
  }

  return (
    <section
      aria-label="Discord entegrasyon durumu"
      className="rounded-2xl border border-amber-400/20 bg-[#131720] p-4 sm:p-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-xl bg-amber-500/10 border border-amber-400/25 flex items-center justify-center shrink-0">
            <AlertTriangle className="h-4 w-4 text-amber-300" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-white">
                Web Tabanlı RPC Yönetimi Aktif
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                <ShieldCheck className="h-3 w-3" /> Kayıt & Önizleme Hazır
              </span>
              <span className="inline-flex items-center rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                Doğrudan Web Yayını: Desteklenmiyor
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">
              {status?.reason ??
                'Discord, tarayıcıdan kişisel profile doğrudan Rich Presence yayını için resmi bir REST API sunmaz. Bu panelde profillerinizi güvenle yönetebilir, önizleyebilir ve yerel IPC scriptleri dışa aktarabilirsiniz.'}
            </p>
            {status?.activeProfileName && (
              <p className="text-[11px] text-sky-300">
                Web&apos;de seçili profil: <strong>{status.activeProfileName}</strong>{' '}
                (Discord profilinde canlı yayın için yerel istemci gerekir)
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 self-start sm:self-center shrink-0 rounded-lg border border-white/10 bg-[#0c1118] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-white/25 hover:text-white transition-colors cursor-pointer"
        >
          <Info className="h-3.5 w-3.5" />
          {expanded ? 'Detayı gizle' : 'Teknik detay'}
        </button>
      </div>

      {expanded && (
        <div className="mt-4 pt-4 border-t border-white/[0.07] grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-300">
          <div className="space-y-1.5">
            <div className="font-semibold text-white">Desteklenen Aktarım Yöntemleri</div>
            <ul className="space-y-1 list-disc pl-4 text-slate-300">
              {(status?.supportedTransports ?? []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-2">
            <div className="font-semibold text-white">Güvenlik Taahhüdü</div>
            <p className="text-slate-400 leading-relaxed">
              Nexus Platform hiçbir zaman Discord kullanıcı tokeni istemez, self-bot kullanmaz
              ve resmi olmayan endpoint&apos;lere istek göndermez.
            </p>
            <a
              href={status?.officialDocsUrl ?? 'https://discord.com/developers/docs/rich-presence/overview'}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 underline underline-offset-4"
            >
              Resmi Discord Rich Presence Dokümantasyonu <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
