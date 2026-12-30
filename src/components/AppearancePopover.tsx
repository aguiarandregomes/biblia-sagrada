import { Minus, Plus } from 'lucide-react';
import type { FontChoice, LayoutMode, LineSpacing, ReadingMode, ReadingSettings, ThemeMode } from '../types/bible';

interface AppearancePopoverProps {
  settings: ReadingSettings;
  onChange: (next: Partial<ReadingSettings>) => void;
}

const THEMES: { id: ThemeMode; label: string; bg: string; fg: string }[] = [
  { id: 'paper', label: 'Papel', bg: '#faf7f2', fg: '#1f1a15' },
  { id: 'sepia', label: 'Sépia', bg: '#f3ebd8', fg: '#2d2217' },
  { id: 'night', label: 'Noite', bg: '#151412', fg: '#e8e1d5' },
];

const FONTS: { id: FontChoice; label: string; family: string }[] = [
  { id: 'newsreader', label: 'Clássica', family: "'Newsreader', Georgia, serif" },
  { id: 'lora', label: 'Editorial', family: "'Lora', Georgia, serif" },
  { id: 'inter', label: 'Moderna', family: "'Inter', sans-serif" },
];

const SPACINGS: { id: LineSpacing; label: string }[] = [
  { id: 'compact', label: 'Compacto' },
  { id: 'comfortable', label: 'Médio' },
  { id: 'relaxed', label: 'Amplo' },
];

const LAYOUTS: { id: LayoutMode; label: string }[] = [
  { id: 'verses', label: 'Por versículo' },
  { id: 'paragraph', label: 'Parágrafo' },
];

export function AppearancePopover({ settings, onChange }: AppearancePopoverProps) {
  return (
    <div className="popover-card align-right" role="dialog" aria-label="Aparência de leitura">
      <div className="control-group">
        <div className="control-label">Tema de leitura</div>
        <div className="theme-grid">
          {THEMES.map(t => (
            <button
              key={t.id}
              className={`theme-swatch-card ${settings.theme === t.id ? 'active' : ''}`}
              style={{ background: t.bg, color: t.fg }}
              onClick={() => onChange({ theme: t.id })}
            >
              <span style={{ fontFamily: "'Newsreader', serif", fontSize: 16 }}>Aa</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="control-group">
        <div className="control-label">Tipografia</div>
        <div className="segmented-row">
          {FONTS.map(f => (
            <button
              key={f.id}
              className={`segmented-btn ${settings.font === f.id ? 'active' : ''}`}
              style={{ fontFamily: f.family }}
              onClick={() => onChange({ font: f.id })}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="control-group">
        <div className="control-label">
          <span>Tamanho da fonte</span>
          <span>{settings.fontSize}px</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            className="btn-ghost"
            style={{ padding: '6px 10px' }}
            onClick={() => onChange({ fontSize: Math.max(15, settings.fontSize - 1) })}
            aria-label="Diminuir fonte"
          >
            <Minus size={14} />
          </button>
          <input
            type="range"
            min={15}
            max={28}
            value={settings.fontSize}
            onChange={e => onChange({ fontSize: Number(e.target.value) })}
            style={{ flex: 1, accentColor: 'var(--accent)' }}
            aria-label="Tamanho da fonte"
          />
          <button
            className="btn-ghost"
            style={{ padding: '6px 10px' }}
            onClick={() => onChange({ fontSize: Math.min(28, settings.fontSize + 1) })}
            aria-label="Aumentar fonte"
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      <div className="control-group">
        <div className="control-label">Espaçamento</div>
        <div className="segmented-row">
          {SPACINGS.map(s => (
            <button
              key={s.id}
              className={`segmented-btn ${settings.lineSpacing === s.id ? 'active' : ''}`}
              onClick={() => onChange({ lineSpacing: s.id })}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="control-group">
        <div className="control-label">Modo de estudo</div>
        <div className="segmented-row" style={{ gridTemplateColumns: '1fr 1fr', gridAutoFlow: 'row' }}>
          {(
            [
              { id: 'pt', label: 'Português' },
              { id: 'interlinear', label: 'Interlinear' },
              { id: 'parallel', label: 'Paralelo' },
              { id: 'original_cards', label: 'Original' },
            ] as { id: ReadingMode; label: string }[]
          ).map(m => (
            <button
              key={m.id}
              className={`segmented-btn ${settings.readingMode === m.id ? 'active' : ''}`}
              onClick={() => onChange({ readingMode: m.id })}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="control-group">
        <div className="control-label">Formato do texto</div>
        <div className="segmented-row">
          {LAYOUTS.map(l => (
            <button
              key={l.id}
              className={`segmented-btn ${settings.layout === l.id ? 'active' : ''}`}
              onClick={() => onChange({ layout: l.id })}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <div className="control-group" style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
        <label className="toggle-row" style={{ cursor: 'pointer' }}>
          <span>Notas de rodapé</span>
          <input
            type="checkbox"
            checked={settings.showFootnotes}
            onChange={e => onChange({ showFootnotes: e.target.checked })}
            style={{ accentColor: 'var(--accent)' }}
          />
        </label>
        <label className="toggle-row" style={{ cursor: 'pointer' }}>
          <span>Versículo do dia</span>
          <input
            type="checkbox"
            checked={settings.showVerseOfDay}
            onChange={e => onChange({ showVerseOfDay: e.target.checked })}
            style={{ accentColor: 'var(--accent)' }}
          />
        </label>
        <label className="toggle-row" style={{ cursor: 'pointer' }}>
          <span>Cantilação hebraica</span>
          <input
            type="checkbox"
            checked={settings.showHebrewCantillation}
            onChange={e => onChange({ showHebrewCantillation: e.target.checked })}
            style={{ accentColor: 'var(--accent)' }}
          />
        </label>
      </div>
    </div>
  );
}
