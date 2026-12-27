import { Select } from './Select';

export function ChannelSelect({ channels = [], value, onChange, placeholder = 'Kanal Seçin', ...props }) {
  const safeChannels = Array.isArray(channels) ? channels : [];
  
  const categories = safeChannels.filter(c => c && c.type === 4);
  const otherChannels = safeChannels.filter(c => c && c.type !== 4);
  
  // Eğer sadece Discord Kategori kanalları (type === 4) verilmişse direkt listele
  if (categories.length > 0 && otherChannels.length === 0) {
    return (
      <Select value={value || ''} onChange={(e) => onChange(e.target.value)} {...props}>
        <option value="">{placeholder}</option>
        {categories.map(category => (
          <option key={category.id} value={category.id}>
            📂 {category.name}
          </option>
        ))}
      </Select>
    );
  }

  // Gruplanmış metin/ses kanalları
  const groupedChannels = [];
  
  // Kategorisiz kanallar
  const noCategoryItems = otherChannels.filter(c => !c.parent_id || !categories.find(cat => cat.id === c.parent_id));
  if (noCategoryItems.length > 0) {
    groupedChannels.push({
      category: { id: 'none', name: 'Kanallar' },
      items: noCategoryItems
    });
  }
  
  // Kategorili kanallar
  categories.forEach(category => {
    const items = otherChannels.filter(c => c.parent_id === category.id);
    if (items.length > 0) {
      groupedChannels.push({
        category,
        items
      });
    }
  });

  return (
    <Select value={value || ''} onChange={(e) => onChange(e.target.value)} {...props}>
      <option value="">{placeholder}</option>
      {groupedChannels.map(group => (
        <optgroup key={group.category.id} label={group.category.name}>
          {group.items.map(channel => (
            <option key={channel.id} value={channel.id}>
              {channel.type === 2 ? '🔊 ' : '💬 '} {channel.name}
            </option>
          ))}
        </optgroup>
      ))}
    </Select>
  );
}
