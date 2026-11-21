export function scoreColor(score: number): string {
  const s = Math.max(0, Math.min(100, score))
  const hue = s <= 50 ? (s / 50) * 32 : 32 + ((s - 50) / 50) * 108
  return `hsl(${hue.toFixed(0)} 82% 55%)`
}
