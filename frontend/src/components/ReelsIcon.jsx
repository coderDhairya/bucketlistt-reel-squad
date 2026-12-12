export default function ReelsIcon({ size = 24, className }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className={`reels-icon ${className || ''}`}
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.5" y="1.5" width="17" height="21" rx="5.5" />
      <path d="M9.5 8.7a.8.8 0 0 1 1.2-.7l5.3 3.3a.85.85 0 0 1 0 1.4L10.7 16a.8.8 0 0 1-1.2-.7z" fill="currentColor" stroke="none" />
    </svg>
  )
}
