export const THEMES = [
  {
    id: 'asphalt',
    label: 'Asphalt',
    description: 'Night-road dark theme with a sodium-light orange accent.',
  },
] as const

export type ThemeId = (typeof THEMES)[number]['id']

export function getActiveTheme(): ThemeId {
  if (typeof document === 'undefined') return 'asphalt'
  const id = document.documentElement.getAttribute('data-theme') as ThemeId | null
  return id ?? 'asphalt'
}
