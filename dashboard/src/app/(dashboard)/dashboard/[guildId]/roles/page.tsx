'use client';

import { useEffect, useState, use } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/providers/ToastProvider';
import { Users, Plus, Trash2, Shield, Info, X, Search, UserPlus, UserMinus, AlertTriangle, Palette } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

const PERMISSIONS = {
  ADMINISTRATOR: 8n,
  MANAGE_GUILD: 32n,
  KICK_MEMBERS: 2n,
  BAN_MEMBERS: 4n,
  MANAGE_CHANNELS: 16n,
  MANAGE_MESSAGES: 8192n,
  MANAGE_ROLES: 268435456n,
};

export default function RolesPage({ params }) {
  const { guildId } = (use(params) as any);
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [roleMenus, setRoleMenus] = useState<any[]>([]);
  const [serverRoles, setServerRoles] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [selectedRole, setSelectedRole] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Role management states
  const [manageMode, setManageMode] = useState<any>(null); // 'give', 'take', 'remove_all'
  const [manageRoleId, setManageRoleId] = useState('');
  const [manageUserId, setManageUserId] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [processing, setProcessing] = useState(false);

  // Create role states
  const [showCreateRole, setShowCreateRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleColor, setNewRoleColor] = useState('#5865F2');
  const [creating, setCreating] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [roleToDelete, setRoleToDelete] = useState<any>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await secureFetch(`/api/guilds/${guildId}/roles`);
        if (!res.ok) throw new Error('Failed to fetch');
        const json = await res.json();
        setRoleMenus(json.menus || []);
        setServerRoles(json.serverRoles || []);
        setMembers(json.members || []);
      } catch (err) {
        toast({ title: 'Hata', description: err.message, type: 'error' });
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [guildId]);

  // Role management action
  const handleRoleAction = async (action, userId, roleId) => {
    setProcessing(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/roles/manage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, userId, roleId })
      });
      
      const data = await res.json();
      if (res.ok) {
        toast({ title: 'Başarılı', description: data.message, type: 'success' });
        setManageMode(null);
        setManageUserId('');
        setManageRoleId('');
        setMemberSearch('');
      } else {
        toast({ title: 'Hata', description: data.error || 'Bir hata oluştu', type: 'error' });
      }
    } catch (err) {
      toast({ title: 'Hata', description: 'İstek gönderilirken hata oluştu', type: 'error' });
    } finally {
      setProcessing(false);
    }
  };

  // Create role
  const handleCreateRole = async () => {
    if (!newRoleName.trim()) {
      toast({ title: 'Uyarı', description: 'Rol adı boş olamaz', type: 'error' });
      return;
    }
    setCreating(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/roles/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newRoleName, color: newRoleColor })
      });
      
      const data = await res.json();
      if (res.ok) {
        toast({ title: 'Başarılı', description: `"${newRoleName}" rolü oluşturuldu!`, type: 'success' });
        // Add the new role to local state
        if (data.role) {
          setServerRoles(prev => [data.role, ...prev].sort((a, b) => b.position - a.position));
        }
        setNewRoleName('');
        setNewRoleColor('#5865F2');
        setShowCreateRole(false);
      } else {
        toast({ title: 'Hata', description: data.error || 'Rol oluşturulamadı', type: 'error' });
      }
    } catch (err) {
      toast({ title: 'Hata', description: 'Rol oluşturulurken hata oluştu', type: 'error' });
    } finally {
      setCreating(false);
    }
  };

  const confirmDeleteRole = (role) => {
    setRoleToDelete(role);
    setDeleteModalOpen(true);
  };

  const executeDeleteRole = async () => {
    if (!roleToDelete) return;
    const roleId = roleToDelete.id;
    setProcessing(true);
    
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/roles/delete`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleId })
      });
      
      const data = await res.json();
      if (res.ok) {
        toast({ title: 'Başarılı', description: 'Rol silindi.', type: 'success' });
        setServerRoles(prev => prev.filter(r => r.id !== roleId));
      } else {
        toast({ title: 'Hata', description: data.error || 'Rol silinemedi', type: 'error' });
      }
    } catch (err) {
      toast({ title: 'Hata', description: 'Silme işlemi başarısız', type: 'error' });
    } finally {
      setProcessing(false);
      setDeleteModalOpen(false);
      setRoleToDelete(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  // Filter out @everyone if you want, or keep it, and apply search filter
  const displayRoles = serverRoles
    .filter(r => r.id !== guildId)
    .filter(r => r.name.toLowerCase().includes(searchQuery.toLowerCase()));

  const filteredMembers = members.filter(m => 
    m.username?.toLowerCase().includes(memberSearch.toLowerCase()) ||
    m.global_name?.toLowerCase().includes(memberSearch.toLowerCase()) ||
    m.id?.includes(memberSearch)
  ).slice(0, 20); // Max 20 results

  return (
    <div className="space-y-8 animate-fadeIn">
      <div>
        <h1 className="text-2xl font-bold text-white">Rol Sistemi</h1>
        <p className="text-gray-400">Rol menülerini, sunucu rollerini yönetin. Kullanıcılara rol verin, alın veya yeni rol oluşturun.</p>
      </div>

      {/* Role Management Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-green-400" />
            Rol Yönetimi
          </CardTitle>
          <CardDescription>
            Kullanıcılara rol verin, rollerini alın veya bir rolü herkesten kaldırın.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3 mb-6">
            <Button
              variant={manageMode === 'give' ? 'default' : 'outline'}
              size="sm"
              onClick={() => { setManageMode(manageMode === 'give' ? null : 'give'); setManageUserId(''); setManageRoleId(''); setMemberSearch(''); }}
            >
              <UserPlus className="h-4 w-4 mr-2" />
              Rol Ver
            </Button>
            <Button
              variant={manageMode === 'take' ? 'default' : 'outline'}
              size="sm"
              onClick={() => { setManageMode(manageMode === 'take' ? null : 'take'); setManageUserId(''); setManageRoleId(''); setMemberSearch(''); }}
            >
              <UserMinus className="h-4 w-4 mr-2" />
              Rol Al
            </Button>
            <Button
              variant={manageMode === 'remove_all' ? 'destructive' : 'outline'}
              size="sm"
              onClick={() => { setManageMode(manageMode === 'remove_all' ? null : 'remove_all'); setManageRoleId(''); }}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Herkesten Al
            </Button>
            <Button
              variant={showCreateRole ? 'default' : 'outline'}
              size="sm"
              onClick={() => setShowCreateRole(!showCreateRole)}
            >
              <Plus className="h-4 w-4 mr-2" />
              Yeni Rol Oluştur
            </Button>
          </div>

          {/* Give or Take Role */}
          {(manageMode === 'give' || manageMode === 'take') && (
            <div className="space-y-4 p-4 rounded-lg border border-white/10 bg-black">
              <h3 className="text-sm font-semibold text-white">
                {manageMode === 'give' ? '🟢 Rol Ver' : '🔴 Rol Al'}
              </h3>
              
              {/* Role selection */}
              <div className="space-y-2">
                <label className="text-xs text-gray-400">Rol Seçin</label>
                <select
                  value={manageRoleId}
                  onChange={(e) => setManageRoleId(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-panel px-4 py-2.5 text-sm text-white focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="">Rol seçin...</option>
                  {serverRoles.filter(r => r.id !== guildId).map(role => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Member search */}
              <div className="space-y-2">
                <label className="text-xs text-gray-400">Kullanıcı Arayın</label>
                <Input
                  placeholder="Kullanıcı adı veya ID ile ara..."
                  value={memberSearch}
                  onChange={(e) => { setMemberSearch(e.target.value); setManageUserId(''); }}
                />
                
                {memberSearch.length > 0 && (
                  <div className="max-h-48 overflow-y-auto rounded-lg border border-white/10 bg-black">
                    {filteredMembers.length === 0 ? (
                      <p className="p-3 text-xs text-gray-500">Kullanıcı bulunamadı</p>
                    ) : (
                      filteredMembers.map(member => (
                        <button
                          key={member.id}
                          onClick={() => { setManageUserId(member.id); setMemberSearch(member.global_name || member.username); }}
                          className={`w-full flex items-center gap-3 p-2.5 hover:bg-white/5 transition-colors text-left ${manageUserId === member.id ? 'bg-primary/10 border-l-2 border-primary' : ''}`}
                        >
                          <img
                            src={member.avatar}
                            alt=""
                            className="w-7 h-7 rounded-full"
                          />
                          <div>
                            <p className="text-sm text-white">{member.global_name || member.username}</p>
                            <p className="text-[10px] text-gray-500">{member.username} • {member.id}</p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <Button
                disabled={!manageRoleId || !manageUserId || processing}
                onClick={() => handleRoleAction(manageMode, manageUserId, manageRoleId)}
                className="w-full"
              >
                {processing ? <Spinner size="sm" className="mr-2" /> : null}
                {processing ? 'İşleniyor...' : (manageMode === 'give' ? 'Rolü Ver' : 'Rolü Al')}
              </Button>
            </div>
          )}

          {/* Remove from Everyone */}
          {manageMode === 'remove_all' && (
            <div className="space-y-4 p-4 rounded-lg border border-red-500/20 bg-red-500/5">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-red-400">Rolü Herkesten Al</h3>
                  <p className="text-xs text-gray-400 mt-1">
                    Seçtiğiniz rol, sunucudaki tüm kullanıcılardan kaldırılacaktır. Bu işlem geri alınamaz ve sunucu boyutuna göre biraz zaman alabilir.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs text-gray-400">Kaldırılacak Rol</label>
                <select
                  value={manageRoleId}
                  onChange={(e) => setManageRoleId(e.target.value)}
                  className="w-full rounded-lg border border-red-500/20 bg-panel px-4 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                >
                  <option value="">Rol seçin...</option>
                  {serverRoles.filter(r => r.id !== guildId).map(role => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>
              </div>

              <Button
                variant="destructive"
                disabled={!manageRoleId || processing}
                onClick={() => handleRoleAction('remove_from_everyone', null, manageRoleId)}
                className="w-full"
              >
                {processing ? <Spinner size="sm" className="mr-2" /> : <Trash2 className="h-4 w-4 mr-2" />}
                {processing ? 'Kuyrağa Alınıyor...' : 'Herkesten Kaldır'}
              </Button>
            </div>
          )}

          {/* Create New Role */}
          {showCreateRole && (
            <div className="space-y-4 p-4 rounded-lg border border-white/10 bg-black">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Plus className="h-4 w-4 text-primary" />
                Yeni Rol Oluştur
              </h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs text-gray-400">Rol Adı</label>
                  <Input
                    placeholder="Rol adı girin..."
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                    maxLength={100}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs text-gray-400 flex items-center gap-2">
                    <Palette className="h-3 w-3" />
                    Renk
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={newRoleColor}
                      onChange={(e) => setNewRoleColor(e.target.value)}
                      className="w-10 h-10 rounded-lg border border-white/10 bg-transparent cursor-pointer"
                    />
                    <Input
                      value={newRoleColor}
                      onChange={(e) => setNewRoleColor(e.target.value)}
                      placeholder="#5865F2"
                      className="flex-1"
                    />
                  </div>
                </div>
              </div>

              <Button
                disabled={!newRoleName.trim() || creating}
                onClick={handleCreateRole}
                className="w-full"
              >
                {creating ? <Spinner size="sm" className="mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
                {creating ? 'Oluşturuluyor...' : 'Rol Oluştur'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Server Roles */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" />
              Sunucu Rolleri
              <Badge variant="info">{displayRoles.length}</Badge>
            </CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Rol ara..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
          </div>
          <CardDescription>
            Sunucunuzda bulunan tüm rollerin listesi ve ID bilgileri.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-h-96 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
            {displayRoles.length === 0 ? (
              <p className="text-sm text-gray-500">Aramanıza uygun rol bulunamadı.</p>
            ) : (
              displayRoles.map((role) => (
                <div
                  key={role.id}
                  className="flex items-center justify-between rounded-lg border border-white/5 bg-black/20 p-3 hover:bg-black transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-4 h-4 rounded-full"
                      style={{ backgroundColor: role.color ? `#${role.color.toString(16).padStart(6, '0')}` : '#99aab5' }}
                    />
                    <span className="text-sm font-medium text-white">{role.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="text-xs text-gray-400 bg-black px-2 py-1 rounded">
                      {role.id}
                    </code>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0 text-blue-400 hover:text-blue-300 hover:bg-blue-400/10"
                      onClick={() => setSelectedRole(role)}
                      title="Detaylar"
                    >
                      <Info className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0 text-red-400 hover:text-red-300 hover:bg-red-400/10"
                      onClick={() => confirmDeleteRole(role)}
                      title="Sil"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Role Details Modal */}
      <Modal
        isOpen={!!selectedRole}
        onClose={() => setSelectedRole(null)}
        title={
          selectedRole ? (
            <div className="flex items-center gap-3">
              <div
                className="w-5 h-5 rounded-full ring-2 ring-white/20 shrink-0"
                style={{ backgroundColor: selectedRole.color ? `#${selectedRole.color.toString(16).padStart(6, '0')}` : '#99aab5' }}
              />
              <span>{selectedRole.name}</span>
            </div>
          ) : ''
        }
        maxWidth="max-w-lg"
      >
        {selectedRole && (() => {
          const roleColor = selectedRole.color ? `#${selectedRole.color.toString(16).padStart(6, '0')}` : '#99aab5';
          const isAdmin = (BigInt(selectedRole.permissions) & PERMISSIONS.ADMINISTRATOR) === PERMISSIONS.ADMINISTRATOR;
          const roleMembers = members.filter(m => m.roles?.includes(selectedRole.id));

          return (
            <div className="space-y-5">
              {/* Color Banner */}
              <div 
                className="h-16 -mx-6 -mt-4 rounded-b-xl relative overflow-hidden"
                style={{ background: `linear-gradient(135deg, ${roleColor}40, ${roleColor}15)` }}
              >
                <div className="absolute inset-0" style={{ background: `linear-gradient(90deg, ${roleColor}30, transparent)` }} />
                <div className="absolute bottom-3 left-4 flex items-center gap-2">
                  <code className="text-xs font-mono px-2 py-0.5 rounded bg-black/40 text-white/80 backdrop-blur-sm">
                    ID: {selectedRole.id}
                  </code>
                </div>
              </div>

              {/* Info Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Palette className="w-3.5 h-3.5 text-gray-400" />
                    <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">Renk</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: roleColor }} />
                    <p className="text-sm font-semibold text-white font-mono uppercase">{selectedRole.color ? roleColor : 'Varsayılan'}</p>
                  </div>
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Shield className="w-3.5 h-3.5 text-gray-400" />
                    <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">Pozisyon</p>
                  </div>
                  <p className="text-sm font-semibold text-white">{selectedRole.position}</p>
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 space-y-1.5">
                  <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">Ayrı Gösterim</p>
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${selectedRole.hoist ? 'bg-emerald-400' : 'bg-gray-600'}`} />
                    <p className="text-sm font-medium text-white">{selectedRole.hoist ? 'Aktif' : 'Kapalı'}</p>
                  </div>
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 space-y-1.5">
                  <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">Etiketlenebilir</p>
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${selectedRole.mentionable ? 'bg-emerald-400' : 'bg-gray-600'}`} />
                    <p className="text-sm font-medium text-white">{selectedRole.mentionable ? 'Aktif' : 'Kapalı'}</p>
                  </div>
                </div>
              </div>
              
              {/* Permissions */}
              <div className="space-y-2.5">
                <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5" />
                  Önemli Yetkiler
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(PERMISSIONS).map(([name, bit]: [string, any]) => {
                    const hasPerm = (BigInt(selectedRole.permissions) & bit) === bit;
                    if (hasPerm || (isAdmin && name !== 'ADMINISTRATOR')) {
                      return (
                        <Badge 
                          key={name} 
                          variant={name === 'ADMINISTRATOR' ? 'error' : 'default'} 
                          className="text-[10px] font-medium"
                        >
                          {name === 'ADMINISTRATOR' ? '👑 ' : ''}{name.replaceAll('_', ' ')}
                        </Badge>
                      );
                    }
                    return null;
                  })}
                  {BigInt(selectedRole.permissions) === 0n && (
                    <span className="text-xs text-gray-500 italic">Özel yetki bulunmuyor</span>
                  )}
                </div>
              </div>

              {/* Role Members */}
              <div className="space-y-2.5">
                <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider flex items-center gap-2">
                  <Users className="w-3.5 h-3.5" />
                  Bu Role Sahip Üyeler
                  <Badge variant="neutral" className="text-[10px] ml-1">{roleMembers.length}</Badge>
                </p>
                {roleMembers.length === 0 ? (
                  <p className="text-xs text-gray-500 italic py-2">Bu role sahip üye bulunamadı.</p>
                ) : (
                  <div className="max-h-40 overflow-y-auto space-y-1 rounded-lg border border-white/[0.06] bg-white/[0.01] p-1.5 custom-scrollbar">
                    {roleMembers.slice(0, 30).map(member => (
                      <div key={member.id} className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-md hover:bg-white/[0.04] transition-colors">
                        <img 
                          src={member.avatar || 'https://cdn.discordapp.com/embed/avatars/0.png'}
                          onError={(e: any) => { e.target.onerror = null; e.target.src = 'https://cdn.discordapp.com/embed/avatars/0.png'; }}
                          className="w-6 h-6 rounded-full border border-white/10 shrink-0"
                          alt=""
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-white truncate">{member.global_name || member.username}</p>
                        </div>
                        <code className="text-[10px] text-gray-500 font-mono shrink-0">{member.id}</code>
                      </div>
                    ))}
                    {roleMembers.length > 30 && (
                      <p className="text-[10px] text-gray-500 text-center py-1">ve {roleMembers.length - 30} kişi daha...</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Role Menus */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-blue-400" />
              Rol Menüleri
              <Badge variant="info">{roleMenus.length}</Badge>
            </CardTitle>
          </div>
          <CardDescription>
            Bot üzerinden oluşturulmuş rol menülerini buradan görüntüleyebilirsiniz.
            Yeni rol menüsü oluşturmak için Discord üzerinden <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-primary">.roller</code> komutunu kullanın.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {roleMenus.length === 0 ? (
            <div className="rounded-lg border border-dashed border-white/10 p-8 text-center">
              <Users className="mx-auto mb-3 h-10 w-10 text-gray-600" />
              <p className="text-sm text-gray-500">Henüz rol menüsü oluşturulmamış.</p>
              <p className="mt-1 text-xs text-gray-600">
                Discord'da <code className="rounded bg-white/10 px-1 py-0.5 text-primary">.roller</code> komutunu kullanarak oluşturabilirsiniz.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {roleMenus.map((menu, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-white/10 bg-black/20 p-4 transition-colors hover:bg-black"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-white">
                        Menü #{i + 1}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        Kanal: <span className="font-mono">{menu.channel_id}</span>
                      </p>
                      <p className="text-xs text-gray-500">
                        Mesaj: <span className="font-mono">{menu.message_id}</span>
                      </p>
                    </div>
                    <Badge variant="discord">
                      {menu.role_count || '?'} Rol
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Auto Role Info */}
      <Card>
        <CardHeader>
          <CardTitle>Oto-Rol Ayarı</CardTitle>
          <CardDescription>
            Yeni üyelere otomatik verilecek rolü Genel Ayarlar sayfasından yapılandırabilirsiniz.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            onClick={() => window.location.href = `/dashboard/${guildId}/general`}
          >
            Genel Ayarlara Git
          </Button>
        </CardContent>
      </Card>
      
      {/* Delete Role Modal */}
      <Modal
        isOpen={deleteModalOpen}
        onClose={() => !processing && setDeleteModalOpen(false)}
        title="Rolü Sil"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteModalOpen(false)} disabled={processing}>İptal</Button>
            <Button onClick={executeDeleteRole} isLoading={processing} className="bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20">Sil</Button>
          </>
        }
      >
        <p className="text-sm text-gray-300">
          <strong className="text-white">{roleToDelete?.name}</strong> rolünü silmek istediğinize emin misiniz? Bu işlem geri alınamaz ve botun Discord üzerinde bu rolü silebilmesi için uygun yetkiye sahip olması gerekir.
        </p>
      </Modal>
    </div>
  );
}
