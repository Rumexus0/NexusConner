import { Select } from './Select';

export function RoleSelect({ roles = [], value, onChange, placeholder = 'Rol Seçin', ...props }) {
  const safeRoles = Array.isArray(roles) ? roles : [];
  // Sort roles by position descending
  const sortedRoles = [...safeRoles].sort((a, b) => (b.position || 0) - (a.position || 0));
  
  // Filter out @everyone if you want, or just leave it depending on use case
  const displayRoles = sortedRoles.filter(r => r && r.name !== '@everyone');

  return (
    <Select value={value || ''} onChange={(e) => onChange(e.target.value)} {...props}>
      <option value="">{placeholder}</option>
      {displayRoles.map(role => (
        <option key={role.id} value={role.id} style={{ color: role.color ? `#${role.color.toString(16).padStart(6, '0')}` : 'inherit' }}>
          {role.name}
        </option>
      ))}
    </Select>
  );
}
