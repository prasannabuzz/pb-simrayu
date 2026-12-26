/** Data left, drawn like the trip line: solid for what remains. */
export function DataLine({ left, total }: { left: number; total: number }) {
  return <div role="meter" aria-label="Data left" aria-valuemin={0} aria-valuemax={total} aria-valuenow={left} aria-valuetext={`${left} of ${total} GB`} className="mt-3"><div className="h-3 rounded-full bg-mint"><div className="h-full rounded-full bg-emerald" style={{ width: `${(left / total) * 100}%` }} /></div><p aria-hidden className="mt-1.5 text-[15px] text-muted">of {total} GB</p></div>;
}
