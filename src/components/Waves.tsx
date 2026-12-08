/** Vagues dessinées (décor original), en bas des bandeaux. */
export default function Waves({ className = '' }: { className?: string }) {
  return (
    <svg className={`waves ${className}`} viewBox="0 0 1200 80" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 40 C 150 10, 300 70, 450 40 S 750 10, 900 40 S 1100 70, 1200 40 V80 H0 Z" />
      <path d="M0 55 C 200 30, 350 80, 600 55 S 1000 30, 1200 55 V80 H0 Z" />
    </svg>
  )
}
