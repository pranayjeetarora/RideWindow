export default function Logo({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="RideWindow logo, a rider on a motorcycle in front of a window">
      <rect x="6" y="6" width="52" height="52" rx="7" fill="#1a1410" stroke="var(--color-primary)" strokeWidth="3.5"/>
      <rect x="10.5" y="10.5" width="43" height="43" rx="3" fill="var(--color-primary)" fillOpacity="0.14"/>
      <path d="M10.5 36c9-7 20-9 43-12v-13.5h-43z" fill="var(--color-primary)" fillOpacity="0.18"/>
      <path d="M32 7v50M7 32h50" stroke="var(--color-primary)" strokeWidth="3"/>
      
      <g>
      <g fill="none" stroke="#1a1410" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="16" cy="46" r="8"/>
      <circle cx="49" cy="46" r="8"/>
      </g>
      <g fill="none" stroke="#f6efe6" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="16" cy="46" r="8"/>
      <circle cx="49" cy="46" r="8"/>
      <path d="M44 33l5 13" strokeWidth="3.6"/>
      </g>
      <circle cx="16" cy="46" r="2" fill="var(--color-primary)"/>
      <circle cx="49" cy="46" r="2" fill="var(--color-primary)"/>
      <path d="M10 35q3-3 9-1l11 1q4-5 11-3l3 3-5 4v7H26l-2-6-7-1z" fill="#f6efe6" stroke="#1a1410" strokeWidth="1.3" strokeLinejoin="round"/>
      <path d="M31 40h6v6h-6z" fill="#1a1410" fillOpacity="0.35"/>
      <path d="M24 47l-9 1" stroke="var(--color-primary)" strokeWidth="2.6" strokeLinecap="round"/>
      </g>
      
      <g>
      <g fill="none" stroke="#1a1410" strokeLinecap="round" strokeLinejoin="round">
      <path d="M25 34l10-11" strokeWidth="9.5"/>
      <path d="M35 24l10 7" strokeWidth="6"/>
      <path d="M25 34l10 4 -4 8" strokeWidth="7"/>
      </g>
      <g fill="none" stroke="#f6efe6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M25 34l10-11" strokeWidth="7"/>
      <path d="M35 24l10 7" strokeWidth="3.6"/>
      <path d="M25 34l10 4 -4 8" strokeWidth="4.6"/>
      </g>
      <circle cx="38.5" cy="16.5" r="6" fill="#f6efe6" stroke="#1a1410" strokeWidth="1.6"/>
      <path d="M40.5 14.5h5a3 3 0 0 1 0 5h-5z" fill="var(--color-primary)" stroke="#1a1410" strokeWidth="1"/>
      </g>
    </svg>
  )
}
