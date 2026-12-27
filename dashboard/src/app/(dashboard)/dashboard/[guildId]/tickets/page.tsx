'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { Modal } from '@/components/ui/Modal';
import { Toggle } from '@/components/ui/Toggle';
import { ChannelSelect } from '@/components/ui/ChannelSelect';
import { RoleSelect } from '@/components/ui/RoleSelect';
import { ColorPicker } from '@/components/ui/ColorPicker';
import { useToast } from '@/components/providers/ToastProvider';
import { Ticket, Plus, Trash2, CheckCircle, XCircle, Settings2, Sparkles, FolderPlus, Shield, MessageSquare, Sliders, Image as ImageIcon } from 'lucide-react';
import { secureFetch } from '@/lib/secureFetch';

export default function TicketsPage() {
  const params = useParams();
  const guildId = params.guildId;
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [setupModal, setSetupModal] = useState(false);
  const [setupLoading, setSetupLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState<any>({});
  const [activeTab, setActiveTab] = useState('genel');
  const [channels, setChannels] = useState<any[]>([]);
  const [categoryChannels, setCategoryChannels] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);

  // Advanced Panel Form State
  const [formData, setFormData] = useState({
    channelId: '',
    panelName: 'Destek Paneli',
    panelDescription: 'Destek talebi oluşturmak için aşağıdaki menüden bir konu seçiniz.',
    panelColor: '#5865F2',
    panelImage: '',
    panelThumbnail: '',
    staffRoleId: '',
    logChannelId: '',
    transcriptChannelId: '',
    categoryId: '',
    maxOpenTickets: 1,
    namingScheme: 'ticket-{number}',
    welcomeMessage: 'Merhaba {user}! Destek talebiniz oluşturuldu. Lütfen sorununuzu detaylı bir şekilde açıklayın.',
    closeConfirmation: true,
    autoCloseHours: 0,
    categories: [
      { name: 'Genel Destek', description: 'Genel sorularınız ve yardım için', emoji: '💬', staffRoleId: '' },
      { name: 'Şikayet & Bildirim', description: 'Kullanıcı ve kural ihlali bildirimleri', emoji: '⚠️', staffRoleId: '' },
      { name: 'Ödeme & Satın Alım', description: 'VIP ve destek işlemleri', emoji: '💳', staffRoleId: '' }
    ]
  });

  const fetchData = async () => {
    try {
      const [res, chanRes, roleRes] = await Promise.all([
        secureFetch(`/api/guilds/${guildId}/tickets`),
        secureFetch(`/api/guilds/${guildId}/channels`),
        secureFetch(`/api/guilds/${guildId}/roles`)
      ]);
      if (!res.ok) throw new Error('Ticket verileri alınamadı');
      const json = await res.json();
      setData(json);

      if (chanRes.ok) {
        const rawChannels = await chanRes.json();
        const chList = rawChannels.channels || rawChannels || [];
        setChannels(chList.filter(c => c.type === 0 || c.type === 5));
        setCategoryChannels(chList.filter(c => c.type === 4).sort((a, b) => a.position - b.position));
      }

      if (roleRes.ok) {
        const rawRoles = await roleRes.json();
        setRoles(rawRoles.serverRoles || rawRoles.roles || (Array.isArray(rawRoles) ? rawRoles : []));
      }
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [guildId]);

  const handleAddCategory = () => {
    setFormData(prev => ({
      ...prev,
      categories: [
        ...prev.categories,
        { name: '', description: '', emoji: '🎫', staffRoleId: '' }
      ]
    }));
  };

  const handleRemoveCategory = (index) => {
    setFormData(prev => ({
      ...prev,
      categories: prev.categories.filter((_, i) => i !== index)
    }));
  };

  const handleCategoryChange = (index, field, value) => {
    setFormData(prev => {
      const updated = [...prev.categories];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, categories: updated };
    });
  };

  const handleCreatePanel = async () => {
    if (!formData.channelId) {
      toast({ title: 'Hata', description: 'Lütfen panelin gönderileceği kanalı seçin.', type: 'error' });
      return;
    }
    if (!formData.panelName.trim()) {
      toast({ title: 'Hata', description: 'Panel başlığı boş olamaz.', type: 'error' });
      return;
    }

    const validCategories = formData.categories.filter(c => c.name.trim().length > 0);
    if (validCategories.length === 0) {
      toast({ title: 'Hata', description: 'En az bir geçerli kategori eklemelisiniz.', type: 'error' });
      return;
    }

    setSetupLoading(true);
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/tickets/panel-setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          categories: validCategories
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Panel oluşturulamadı');

      toast({ title: 'Başarılı! 🎉', description: 'Ticket paneli Discord kanalına gönderildi!', type: 'success' });
      setSetupModal(false);
      fetchData();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setSetupLoading(false);
    }
  };

  const handleDeletePanel = async (panelId) => {
    setDeleteLoading(prev => ({ ...prev, [panelId]: true }));
    try {
      const res = await secureFetch(`/api/guilds/${guildId}/tickets?panelId=${panelId}`, {
        method: 'DELETE'
      });
      if (!res.ok) throw new Error('Panel silinemedi');
      toast({ title: 'Başarılı', description: 'Ticket paneli kaldırıldı', type: 'success' });
      fetchData();
    } catch (err) {
      toast({ title: 'Hata', description: err.message, type: 'error' });
    } finally {
      setDeleteLoading(prev => ({ ...prev, [panelId]: false }));
    }
  };

  if (loading) {
    return <div className="flex h-64 items-center justify-center"><Spinner size="lg" /></div>;
  }

  const tickets = data?.tickets || [];
  const panels = data?.panels || [];
  const openCount = tickets.filter(t => t.status === 'open').length;
  const closedCount = tickets.filter(t => t.status !== 'open').length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Ticket className="h-6 w-6 text-blue-400" /> Ticket Sistemi
        </h1>
        <p className="text-gray-400 mt-1">Sunucunuzdaki destek biletlerini ve özelleştirilebilir panelleri yönetin.</p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-4 p-6">
            <div className="rounded-xl bg-blue-500/20 p-3"><Ticket className="h-5 w-5 text-blue-400" /></div>
            <div>
              <p className="text-sm text-gray-400">Toplam Bilet</p>
              <p className="text-2xl font-bold text-white">{tickets.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-6">
            <div className="rounded-xl bg-green-500/20 p-3"><CheckCircle className="h-5 w-5 text-green-400" /></div>
            <div>
              <p className="text-sm text-gray-400">Açık</p>
              <p className="text-2xl font-bold text-white">{openCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-6">
            <div className="rounded-xl bg-gray-500/20 p-3"><XCircle className="h-5 w-5 text-gray-400" /></div>
            <div>
              <p className="text-sm text-gray-400">Kapatılmış</p>
              <p className="text-2xl font-bold text-white">{closedCount}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Installed Panels List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Settings2 className="w-5 h-5 text-yellow-400" /> Kurulu Ticket Panelleri ({panels.length})
          </h2>
          {panels.length > 0 && (
            <Button onClick={() => setSetupModal(true)} size="sm" className="discord-gradient">
              <Plus className="mr-1.5 h-4 w-4" /> Yeni Panel Ekle
            </Button>
          )}
        </div>

        {panels.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {panels.map(panel => (
              <Card key={panel.id} className="relative overflow-hidden border-white/10 bg-white/[0.02] hover:bg-white/[0.04] transition-all">
                <div 
                  className="absolute top-0 left-0 right-0 h-1" 
                  style={{ backgroundColor: panel.panel_color || '#5865F2' }} 
                />
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg text-white">{panel.panel_name || 'Ticket Paneli'}</CardTitle>
                      <CardDescription className="text-xs text-gray-400 mt-1">
                        Kanal: <span className="text-blue-400 font-mono">#{channels.find(c => c.id === panel.channel_id)?.name || panel.channel_id}</span>
                      </CardDescription>
                    </div>
                    <Button 
                      variant="destructive" 
                      size="sm" 
                      className="h-8"
                      disabled={deleteLoading[panel.id]}
                      onClick={() => handleDeletePanel(panel.id)}
                    >
                      {deleteLoading[panel.id] ? <Spinner size="sm" /> : <Trash2 className="w-4 h-4" />}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-gray-300 line-clamp-2 bg-black/40 p-2.5 rounded-lg border border-white/5">
                    {panel.panel_description}
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="text-gray-400">Yetkili Rol: <span className="text-white font-medium">{roles.find(r => r.id === panel.staff_role_id)?.name || 'Atanmamış'}</span></div>
                    <div className="text-gray-400">Max Ticket: <span className="text-white font-medium">{panel.max_open_tickets || 1}</span></div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs">
                    <span className="text-gray-400">Panel Durumu:</span>
                    <Badge variant="success">Kanala Gönderildi</Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="border-dashed border-white/10 bg-white/[0.01]">
            <CardHeader className="text-center py-8">
              <div className="mx-auto w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center mb-2">
                <Sparkles className="w-6 h-6 text-blue-400" />
              </div>
              <CardTitle className="text-white">Ticket Paneli Bulunamadı</CardTitle>
              <CardDescription>Sunucunuza özel özelleştirilebilir bir ticket paneli oluşturup Discord kanalına gönderebilirsiniz.</CardDescription>
              <div className="pt-4 flex justify-center">
                <Button onClick={() => setSetupModal(true)} className="discord-gradient">
                  <Plus className="mr-2 h-4 w-4" /> Paneli Şimdi Oluştur
                </Button>
              </div>
            </CardHeader>
          </Card>
        )}
      </div>

      {/* Recent Tickets Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white">
            Son Biletler
            <Badge variant="info">{tickets.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {tickets.length === 0 ? (
            <p className="text-sm text-gray-500 py-6 text-center">Henüz açılmış bir bilet bulunmuyor.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-left">
                    <th className="pb-3 text-gray-400 font-medium">Kullanıcı</th>
                    <th className="pb-3 text-gray-400 font-medium">Kanal</th>
                    <th className="pb-3 text-gray-400 font-medium">Durum</th>
                    <th className="pb-3 text-gray-400 font-medium">Tarih</th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.slice(0, 20).map((t, i) => (
                    <tr key={i} className="border-b border-white/5 hover:bg-white/[0.02]">
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <img src={t.user_avatar || 'https://cdn.discordapp.com/embed/avatars/0.png'} className="w-6 h-6 rounded-full" alt="" />
                          <span className="text-sm text-white font-medium">{t.user_name || t.user_id}</span>
                        </div>
                      </td>
                      <td className="py-3 text-sm text-gray-300">
                        {t.channel_name ? <span className="text-blue-400">#{t.channel_name}</span> : <span className="font-mono text-xs">{t.channel_id}</span>}
                      </td>
                      <td className="py-3">
                        <Badge variant={t.status === 'open' ? 'success' : 'neutral'}>
                          {t.status === 'open' ? 'Açık' : 'Kapalı'}
                        </Badge>
                      </td>
                      <td className="py-3 text-xs text-gray-500">
                        {t.created_at ? new Date(t.created_at).toLocaleDateString('tr-TR') : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ADVANCED SETUP / CREATE PANEL MODAL */}
      <Modal isOpen={setupModal} onClose={() => setSetupModal(false)} title="🎫 Özelleştirilebilir Ticket Paneli Oluştur">
        {/* Navigation Tabs */}
        <div className="flex border-b border-white/10 mb-6 gap-2 overflow-x-auto pb-1">
          <button 
            onClick={() => setActiveTab('genel')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 ${activeTab === 'genel' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
          >
            <ImageIcon className="w-3.5 h-3.5" /> 1. Panel & Embed
          </button>
          <button 
            onClick={() => setActiveTab('yetkili')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 ${activeTab === 'yetkili' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
          >
            <Shield className="w-3.5 h-3.5" /> 2. Yetkili & Kanallar
          </button>
          <button 
            onClick={() => setActiveTab('gelismis')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 ${activeTab === 'gelismis' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
          >
            <Sliders className="w-3.5 h-3.5" /> 3. Gelişmiş Özellikler
          </button>
          <button 
            onClick={() => setActiveTab('kategoriler')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 ${activeTab === 'kategoriler' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
          >
            <FolderPlus className="w-3.5 h-3.5" /> 4. Menü Kategorileri ({formData.categories.length})
          </button>
        </div>

        <div className="space-y-6 max-h-[65vh] overflow-y-auto pr-2">
          
          {/* TAB 1: PANEL & EMBED */}
          {activeTab === 'genel' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-300">Gönderilecek Kanal (Zorunlu)</label>
                <ChannelSelect 
                  channels={channels}
                  value={formData.channelId}
                  onChange={val => setFormData(p => ({ ...p, channelId: val }))}
                  placeholder="📍 Panelin gönderileceği kanalı seçin..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-gray-300">Panel Başlığı</label>
                  <Input 
                    value={formData.panelName}
                    onChange={e => setFormData(p => ({ ...p, panelName: e.target.value }))}
                    placeholder="Örn: Destek Paneli"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-gray-300">Embed Rengi</label>
                  <ColorPicker 
                    value={formData.panelColor}
                    onChange={color => setFormData(p => ({ ...p, panelColor: color }))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-300">Panel Açıklaması</label>
                <textarea 
                  rows={3}
                  value={formData.panelDescription}
                  onChange={e => setFormData(p => ({ ...p, panelDescription: e.target.value }))}
                  className="w-full bg-black border border-white/10 rounded-lg p-2.5 text-sm text-white focus:border-primary/50 outline-none resize-none"
                  placeholder="Kullanıcılara gösterilecek açıklama..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-gray-300">Panel Görseli (Image URL)</label>
                  <Input 
                    value={formData.panelImage}
                    onChange={e => setFormData(p => ({ ...p, panelImage: e.target.value }))}
                    placeholder="https://... (Embed alt görseli)"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-gray-300">Panel Thumbnail (Küçük Görsel URL)</label>
                  <Input 
                    value={formData.panelThumbnail}
                    onChange={e => setFormData(p => ({ ...p, panelThumbnail: e.target.value }))}
                    placeholder="https://... (Embed sağ üst görsel)"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: YETKİLİ & KANALLAR */}
          {activeTab === 'yetkili' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-gray-300">Varsayılan Ticket Yetkili Rolü</label>
                  <RoleSelect 
                    roles={roles}
                    value={formData.staffRoleId}
                    onChange={val => setFormData(p => ({ ...p, staffRoleId: val }))}
                    placeholder="🛡️ Yetkili rolünü seçin..."
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-gray-300">Ticket Kanallarının Açılacağı Kategori</label>
                  <ChannelSelect 
                    channels={categoryChannels}
                    value={formData.categoryId}
                    onChange={val => setFormData(p => ({ ...p, categoryId: val }))}
                    placeholder="📂 Kanalların açılacağı kategori..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-gray-300">Log Kanalı</label>
                  <ChannelSelect 
                    channels={channels}
                    value={formData.logChannelId}
                    onChange={val => setFormData(p => ({ ...p, logChannelId: val }))}
                    placeholder="📜 Eylemlerin kaydedileceği log kanalı..."
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-gray-300">Transcript Kanalı</label>
                  <ChannelSelect 
                    channels={channels}
                    value={formData.transcriptChannelId}
                    onChange={val => setFormData(p => ({ ...p, transcriptChannelId: val }))}
                    placeholder="📝 Mesaj dökümlerinin kaydedileceği kanal..."
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-300">Max Açık Ticket (Kullanıcı Başına)</label>
                <Input 
                  type="number"
                  min={1}
                  max={5}
                  value={formData.maxOpenTickets}
                  onChange={e => setFormData(p => ({ ...p, maxOpenTickets: e.target.value }))}
                />
              </div>
            </div>
          )}

          {/* TAB 3: GELİŞMİŞ ÖZELLİKLER */}
          {activeTab === 'gelismis' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-300">Kanal İsmi Şablonu</label>
                <Input 
                  value={formData.namingScheme}
                  onChange={e => setFormData(p => ({ ...p, namingScheme: e.target.value }))}
                  placeholder="ticket-{number} veya ticket-{user}"
                />
                <p className="text-[11px] text-gray-500">Değişkenler: <code>{'{number}'}</code> (Bilet No), <code>{'{user}'}</code> (Kullanıcı Adı)</p>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-300">Ticket İçi Karşılama Mesajı</label>
                <textarea 
                  rows={3}
                  value={formData.welcomeMessage}
                  onChange={e => setFormData(p => ({ ...p, welcomeMessage: e.target.value }))}
                  className="w-full bg-black border border-white/10 rounded-lg p-2.5 text-sm text-white focus:border-primary/50 outline-none resize-none"
                  placeholder="Ticket açıldığında gönderilecek mesaj..."
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-300">Inaktif Ticket Otomatik Kapatma (Saat)</label>
                <Input 
                  type="number"
                  min={0}
                  max={168}
                  value={formData.autoCloseHours}
                  onChange={e => setFormData(p => ({ ...p, autoCloseHours: e.target.value }))}
                  placeholder="0 = Deaktif"
                />
              </div>

              <div className="pt-2 border-t border-white/10">
                <div className="flex items-center justify-between p-3 bg-black/40 border border-white/10 rounded-lg">
                  <div>
                    <p className="text-xs font-medium text-white">Kapatma Onayı</p>
                    <p className="text-[10px] text-gray-400">Ticket kapatılırken onay butonu göster</p>
                  </div>
                  <Toggle 
                    checked={formData.closeConfirmation}
                    onChange={val => setFormData(p => ({ ...p, closeConfirmation: val }))}
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: KATEGORİLER */}
          {activeTab === 'kategoriler' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-gray-300 uppercase tracking-wider">Menü Seçenekleri</h3>
                <Button size="sm" variant="outline" onClick={handleAddCategory} className="h-7 text-xs border-white/10">
                  <FolderPlus className="w-3.5 h-3.5 mr-1" /> Kategori Ekle
                </Button>
              </div>

              <div className="space-y-3">
                {formData.categories.map((cat, idx) => (
                  <div key={idx} className="bg-black/60 border border-white/10 rounded-lg p-3 space-y-2 relative">
                    <div className="flex items-center gap-2">
                      <Input 
                        value={cat.emoji}
                        onChange={e => handleCategoryChange(idx, 'emoji', e.target.value)}
                        className="w-12 h-8 text-center px-1"
                        placeholder="💬"
                      />
                      <Input 
                        value={cat.name}
                        onChange={e => handleCategoryChange(idx, 'name', e.target.value)}
                        className="h-8 flex-1 text-xs"
                        placeholder="Kategori Adı (Örn: Genel Destek)"
                      />
                      {formData.categories.length > 1 && (
                        <button onClick={() => handleRemoveCategory(idx)} className="text-gray-500 hover:text-red-400 p-1">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <Input 
                      value={cat.description}
                      onChange={e => handleCategoryChange(idx, 'description', e.target.value)}
                      className="h-7 text-[11px] text-gray-300 bg-transparent border-white/5"
                      placeholder="Açıklama (Örn: Sorularınız ve genel yardım için)"
                    />
                    <div className="pt-1">
                      <label className="text-[10px] text-gray-400 block mb-1">Kategoriye Özel Yetkili Rol (İsteğe Bağlı):</label>
                      <RoleSelect 
                        roles={roles}
                        value={cat.staffRoleId || ''}
                        onChange={val => handleCategoryChange(idx, 'staffRoleId', val)}
                        placeholder="🛡️ Kategoriye özel rol seçin..."
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-4 flex justify-end gap-3 border-t border-white/10">
            <Button variant="outline" onClick={() => setSetupModal(false)}>İptal</Button>
            <Button onClick={handleCreatePanel} disabled={setupLoading} className="discord-gradient">
              {setupLoading ? <Spinner size="sm" className="mr-2" /> : <Sparkles className="w-4 h-4 mr-2" />}
              Paneli Kur & Gönder
            </Button>
          </div>

        </div>
      </Modal>
    </div>
  );
}
