'use client';

import { useCallback, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { secureFetch } from '@/lib/secureFetch';
import { parseApiJson } from '@/lib/rpc/client';
import { RpcStatusBanner } from '@/components/rpc/RpcStatusBanner';
import { RpcProfileList } from '@/components/rpc/RpcProfileList';
import { RpcEditor } from '@/components/rpc/RpcEditor';
import { RpcLivePreview } from '@/components/rpc/RpcLivePreview';
import { RpcPresetLibrary } from '@/components/rpc/RpcPresetLibrary';
import { RpcExportDrawer } from '@/components/rpc/RpcExportDrawer';
import { RpcConfirmModal } from '@/components/rpc/RpcConfirmModal';
import { SYSTEM_RPC_PRESETS } from '@/lib/rpc/presets';
import {
  DEFAULT_RPC_PROFILE_INPUT,
  type RpcPresetCategory,
  type RpcPresetConfig,
  type RpcProfile,
  type RpcProfileInput,
  type RpcStatusResponse,
  type RpcSystemPreset,
  type RpcUserPreset,
} from '@/lib/rpc/types';

interface DeleteTarget {
  kind: 'profile' | 'preset';
  id: number;
  name: string;
}

interface AuthUser {
  id: string;
  username?: string;
  global_name?: string;
  avatar?: string | null;
}

export default function RpcDashboardPage() {
  const { user, login } = useAuth() as { user: AuthUser | null; login: () => void };
  const { toast } = useToast() as {
    toast: (payload: { title: string; description: string; type: 'success' | 'error' | 'info' }) => void;
  };

  const [draft, setDraft] = useState<RpcProfileInput>(DEFAULT_RPC_PROFILE_INPUT);
  const [selectedProfileId, setSelectedProfileId] = useState<number | null>(null);
  const [profiles, setProfiles] = useState<RpcProfile[]>([]);
  const [userPresets, setUserPresets] = useState<RpcUserPreset[]>([]);
  const [systemPresets, setSystemPresets] = useState<readonly RpcSystemPreset[]>(SYSTEM_RPC_PRESETS);
  const [status, setStatus] = useState<RpcStatusResponse | null>(null);

  const [loadingProfiles, setLoadingProfiles] = useState(true);
  const [loadingPresets, setLoadingPresets] = useState(true);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/rpc/status', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as RpcStatusResponse;
        setStatus(data);
      }
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  const loadProfiles = useCallback(async () => {
    if (!user?.id) {
      setProfiles([]);
      setLoadingProfiles(false);
      return;
    }
    setLoadingProfiles(true);
    try {
      const res = await fetch('/api/rpc', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { profiles?: RpcProfile[] };
        setProfiles(Array.isArray(data.profiles) ? data.profiles : []);
      }
    } finally {
      setLoadingProfiles(false);
    }
  }, [user?.id]);

  const loadPresets = useCallback(async () => {
    setLoadingPresets(true);
    try {
      const res = await fetch('/api/rpc/presets', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as {
          presets?: RpcUserPreset[];
          systemPresets?: RpcSystemPreset[];
        };
        if (Array.isArray(data.presets)) setUserPresets(data.presets);
        if (Array.isArray(data.systemPresets) && data.systemPresets.length > 0) {
          setSystemPresets(data.systemPresets);
        }
      }
    } finally {
      setLoadingPresets(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    void loadProfiles();
    void loadPresets();
  }, [loadStatus, loadProfiles, loadPresets, user?.id]);

  const handleSaveProfile = async () => {
    if (!user) {
      toast({
        title: 'Giriş gerekli',
        description: 'RPC profili kaydetmek için Discord ile giriş yapmalısınız.',
        type: 'info',
      });
      login();
      return;
    }

    if (!draft.name.trim()) {
      toast({ title: 'Eksik bilgi', description: 'Etkinlik adı zorunludur.', type: 'error' });
      return;
    }

    setSaving(true);
    try {
      const isUpdate = selectedProfileId !== null;
      const res = await secureFetch(
        isUpdate ? `/api/rpc/${selectedProfileId}` : '/api/rpc',
        {
          method: isUpdate ? 'PATCH' : 'POST',
          body: JSON.stringify(draft),
        }
      );
      const data = await parseApiJson<{
        profile?: RpcProfile;
        warnings?: string[];
        error?: string;
      }>(res, 'Profil kaydedilemedi.');
      if (!res.ok) throw new Error(data.error || 'Profil kaydedilemedi.');

      if (data.profile) {
        setSelectedProfileId(data.profile.id);
      }
      await Promise.all([loadProfiles(), loadStatus()]);
      toast({
        title: isUpdate ? 'Güncellendi' : 'Oluşturuldu',
        description: data.warnings?.[0] || `"${draft.name}" profili kaydedildi.`,
        type: data.warnings?.length ? 'info' : 'success',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Profil kaydedilemedi.';
      toast({ title: 'Hata', description: message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (profile: RpcProfile) => {
    if (!user) return;
    try {
      const action = profile.isActive ? 'deactivate' : 'activate';
      const res = await secureFetch(`/api/rpc/${profile.id}/${action}`, {
        method: 'POST',
      });
      const data = await parseApiJson<{ error?: string; note?: string }>(
        res,
        'İşlem başarısız.'
      );
      if (!res.ok) throw new Error(data.error || 'İşlem başarısız.');

      await Promise.all([loadProfiles(), loadStatus()]);
      toast({
        title: profile.isActive ? 'Seçim kaldırıldı' : 'Web’de seçildi',
        description:
          data.note || `"${profile.name}" ${profile.isActive ? 'pasif' : 'seçili'} olarak işaretlendi.`,
        type: 'info',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'İşlem başarısız.';
      toast({ title: 'Hata', description: message, type: 'error' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const endpoint =
        deleteTarget.kind === 'profile'
          ? `/api/rpc/${deleteTarget.id}`
          : `/api/rpc/presets/${deleteTarget.id}`;
      const res = await secureFetch(endpoint, { method: 'DELETE' });
      const data = await parseApiJson<{ error?: string }>(res, 'Silinemedi.');
      if (!res.ok) throw new Error(data.error || 'Silinemedi.');

      if (deleteTarget.kind === 'profile') {
        if (selectedProfileId === deleteTarget.id) {
          setSelectedProfileId(null);
          setDraft(DEFAULT_RPC_PROFILE_INPUT);
        }
        await Promise.all([loadProfiles(), loadStatus()]);
      } else {
        await loadPresets();
      }
      toast({ title: 'Silindi', description: `"${deleteTarget.name}" kaldırıldı.`, type: 'success' });
      setDeleteTarget(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Silinemedi.';
      toast({ title: 'Hata', description: message, type: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const handleApplyPreset = (name: string, config: RpcPresetConfig) => {
    setDraft({
      name,
      ...config,
      buttons: config.buttons.map((b) => ({ ...b })),
      timestamps: { ...config.timestamps },
      party: { ...config.party },
    });
    toast({ title: 'Şablon uygulandı', description: `"${name}" editöre yüklendi.`, type: 'info' });
  };

  const handleSavePreset = async (
    name: string,
    category: RpcPresetCategory,
    configOverride?: RpcPresetConfig
  ) => {
    if (!user) {
      toast({
        title: 'Giriş gerekli',
        description: 'Şablon kaydetmek için Discord ile giriş yapmalısınız.',
        type: 'info',
      });
      login();
      return;
    }

    const { name: _unused, ...currentConfig } = draft;
    void _unused;
    try {
      const res = await secureFetch('/api/rpc/presets', {
        method: 'POST',
        body: JSON.stringify({
          name,
          category,
          config: configOverride ?? currentConfig,
        }),
      });
      const data = await parseApiJson<{ error?: string }>(res, 'Şablon kaydedilemedi.');
      if (!res.ok) throw new Error(data.error || 'Şablon kaydedilemedi.');

      await loadPresets();
      toast({ title: 'Şablon kaydedildi', description: `"${name}" hesabınıza eklendi.`, type: 'success' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Şablon kaydedilemedi.';
      toast({ title: 'Hata', description: message, type: 'error' });
    }
  };

  const selectedProfile = profiles.find((p) => p.id === selectedProfileId) ?? null;
  const avatarUrl = user?.avatar
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`
    : '/logo.png';
  const displayName = user?.global_name || user?.username || 'Kullanıcı';
  const username = user?.username || 'nexus_user';

  return (
    <div className="min-h-screen flex flex-col bg-[#090a10] text-[#eceef2]">
      <Navbar />

      <main className="flex-1 pt-20 pb-12 px-4 sm:px-6 max-w-[1360px] w-full mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Discord Rich Presence Studio
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Profillerinizi, hazır şablonlarınızı ve canlı kart önizlemenizi tek panelden yönetin.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveProfile()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Save className="h-4 w-4" />
            {saving
              ? 'Kaydediliyor...'
              : selectedProfileId !== null
                ? 'Profili Güncelle'
                : 'Profili Kaydet'}
          </button>
        </div>

        <RpcStatusBanner status={status} loading={loadingStatus} />

        <RpcProfileList
          profiles={profiles}
          selectedId={selectedProfileId}
          loading={loadingProfiles}
          authenticated={Boolean(user)}
          onNew={() => {
            setSelectedProfileId(null);
            setDraft(DEFAULT_RPC_PROFILE_INPUT);
          }}
          onSelect={(profile) => {
            setSelectedProfileId(profile.id);
            setDraft({
              name: profile.name,
              activityType: profile.activityType,
              applicationId: profile.applicationId,
              details: profile.details,
              state: profile.state,
              largeImage: profile.largeImage,
              largeImageText: profile.largeImageText,
              smallImage: profile.smallImage,
              smallImageText: profile.smallImageText,
              buttons: profile.buttons.map((b) => ({ ...b })),
              timestamps: { ...profile.timestamps },
              party: { ...profile.party },
            });
          }}
          onToggleActive={(profile) => void handleToggleActive(profile)}
          onRequestDelete={(profile) =>
            setDeleteTarget({ kind: 'profile', id: profile.id, name: profile.name })
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7">
            <RpcEditor
              profile={draft}
              authenticated={Boolean(user)}
              onChange={setDraft}
              onRequireLogin={login}
              onNotify={toast}
            />
          </div>

          <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
            <RpcLivePreview
              profile={draft}
              displayName={displayName}
              username={username}
              avatarUrl={avatarUrl}
              isSelectedInWeb={Boolean(selectedProfile?.isActive)}
            />
            <RpcExportDrawer profile={draft} onNotify={toast} />
          </div>
        </div>

        <RpcPresetLibrary
          systemPresets={systemPresets}
          userPresets={userPresets}
          loading={loadingPresets}
          authenticated={Boolean(user)}
          onApplyPreset={handleApplyPreset}
          onCloneToAccount={(name, category, cfg) => void handleSavePreset(name, category, cfg)}
          onSaveCurrentAsPreset={(name, category) => void handleSavePreset(name, category)}
          onRequestDeletePreset={(preset) =>
            setDeleteTarget({ kind: 'preset', id: preset.id, name: preset.name })
          }
        />
      </main>

      <footer className="mt-auto border-t border-white/[0.08] px-6 py-6 bg-[#060d14]/90">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2.5">
            <img src="/logo.png" alt="Nexus" className="h-5 w-5 rounded object-cover" />
            <span className="font-semibold text-slate-200">Nexus Platform</span>
            <span className="text-slate-600">/</span>
            <span className="font-mono text-[11px]">RPC Studio</span>
          </div>
          <div className="text-[11px] font-mono text-slate-400">
            Web tabanlı konfigürasyon ve önizleme
          </div>
        </div>
      </footer>

      <RpcConfirmModal
        open={deleteTarget !== null}
        title={deleteTarget?.kind === 'profile' ? 'Profili sil?' : 'Şablonu sil?'}
        description={
          deleteTarget
            ? `"${deleteTarget.name}" kalıcı olarak silinecek. Bu işlem geri alınamaz.`
            : ''
        }
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
