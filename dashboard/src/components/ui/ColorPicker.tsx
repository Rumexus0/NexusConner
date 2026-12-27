import { Input } from './Input';
import { cn } from '@/lib/utils';
import { Palette } from 'lucide-react';

export function ColorPicker({ value, onChange, className = '' }) {
  // Varsayılan renk #5865F2 (Discord Blurple)
  const color = value || '#5865F2';

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="relative group">
        <div 
          className="absolute -inset-1 rounded-xl opacity-20 blur transition-all group-hover:opacity-40"
          style={{ backgroundColor: color }}
        />
        <div className="relative h-10 w-12 shrink-0 overflow-hidden rounded-xl border border-white/[0.08] shadow-sm cursor-pointer transition-transform group-hover:scale-105 bg-white/[0.02]">
          <input
            type="color"
            value={color}
            onChange={(e) => onChange(e.target.value)}
            className="absolute -top-4 -left-4 h-20 w-20 cursor-pointer border-0 bg-transparent p-0 mix-blend-normal"
          />
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity bg-black/20 backdrop-blur-[2px]">
            <Palette className="h-4 w-4 text-white drop-shadow-md" />
          </div>
        </div>
      </div>
      <Input
        type="text"
        value={color}
        onChange={(e) => onChange(e.target.value)}
        placeholder="#5865F2"
        className="font-mono uppercase w-32"
        maxLength={7}
      />
    </div>
  );
}
