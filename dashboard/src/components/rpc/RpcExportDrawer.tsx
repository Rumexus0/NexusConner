'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import {
  buildRpcPayloadJson,
  generateNodeRunnerScript,
  generatePythonRunnerScript,
  type RpcConfig,
} from '@/lib/rpcGenerator';
import type { RpcProfileInput } from '@/lib/rpc/types';

interface RpcExportDrawerProps {
  profile: RpcProfileInput;
  onNotify: (payload: { title: string; description: string; type: 'success' | 'error' | 'info' }) => void;
}

function toLegacyRpcConfig(profile: RpcProfileInput): RpcConfig {
  return {
    clientId: profile.applicationId,
    activityType: profile.activityType === 'custom' ? 'playing' : profile.activityType,
    headerLang: 'tr',
    name: profile.name,
    details: profile.details,
    state: profile.state,
    largeImage: profile.largeImage,
    largeText: profile.largeImageText,
    smallImage: profile.smallImage,
    smallText: profile.smallImageText,
    timerMode: profile.timestamps.mode,
    customHours: profile.timestamps.customHours,
    customMinutes: profile.timestamps.customMinutes,
    customSeconds: profile.timestamps.customSeconds,
    countdownMinutes: profile.timestamps.countdownMinutes,
    partyEnabled: profile.party.enabled,
    partySize: profile.party.size,
    partyMax: profile.party.max,
    buttons: profile.buttons,
  };
}

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function RpcExportDrawer({ profile, onNotify }: RpcExportDrawerProps) {
  const [copied, setCopied] = useState(false);
  const legacyCfg = useMemo(() => toLegacyRpcConfig(profile), [profile]);
  const jsonText = useMemo(() => JSON.stringify(buildRpcPayloadJson(legacyCfg), null, 2), [legacyCfg]);
  const nodeText = useMemo(() => generateNodeRunnerScript(legacyCfg), [legacyCfg]);
  const pyText = useMemo(() => generatePythonRunnerScript(legacyCfg), [legacyCfg]);

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonText);
      setCopied(true);
      onNotify({ title: 'Kopyalandı', description: 'RPC JSON payload kopyalandı.', type: 'success' });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify({ title: 'Hata', description: 'Panoya kopyalanamadı.', type: 'error' });
    }
  };

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#10151c] p-4 space-y-3">
      <div className="text-xs font-semibold text-white">Dışa Aktarım (Yerel IPC Scriptleri)</div>
      <p className="text-[11px] text-slate-400 leading-relaxed">
        Gerçek Discord profilinde yayınlamak için bu ayarları yerel Node.js veya Python scripti olarak indirebilirsiniz.
      </p>
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => downloadText('rpc-runner.mjs', nodeText, 'text/javascript;charset=utf-8')}
          className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] py-2 text-xs font-medium text-white transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Node.js
        </button>
        <button
          type="button"
          onClick={() => downloadText('rpc_runner.py', pyText, 'text/x-python;charset=utf-8')}
          className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#0c1118] hover:border-white/25 py-2 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Python
        </button>
        <button
          type="button"
          onClick={() => void copyJson()}
          className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#0c1118] hover:border-white/25 py-2 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          JSON
        </button>
      </div>
    </div>
  );
}
