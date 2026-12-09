// ドットのゲージ（経験値・HP・回数）。
export function Gauge({ value, max, color, label }: { value: number; max: number; color: string; label?: string }) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div className="gauge">
      {label && <span className="gauge-label">{label}</span>}
      <div className="bar" role="progressbar" aria-valuenow={value} aria-valuemax={max}>
        <div style={{ width: `${ratio * 100}%`, background: color }} />
      </div>
    </div>
  );
}
