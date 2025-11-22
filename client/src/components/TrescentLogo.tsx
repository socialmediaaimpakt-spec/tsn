export default function TrescentLogo({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ec4899" />
          <stop offset="25%" stopColor="#a855f7" />
          <stop offset="50%" stopColor="#8b5cf6" />
          <stop offset="75%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
        <filter id="glow">
          <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
          <feMerge>
            <feMergeNode in="coloredBlur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>
      
      {/* Outer ring with gradient */}
      <circle
        cx="50"
        cy="50"
        r="35"
        stroke="url(#ringGradient)"
        strokeWidth="12"
        fill="none"
        filter="url(#glow)"
        opacity="0.9"
      />
      
      {/* Inner ring for depth */}
      <circle
        cx="50"
        cy="50"
        r="35"
        stroke="url(#ringGradient)"
        strokeWidth="8"
        fill="none"
        opacity="0.6"
      />
      
      {/* Vertical white line in center */}
      <rect
        x="45"
        y="30"
        width="10"
        height="30"
        rx="5"
        fill="white"
        opacity="0.95"
      />
    </svg>
  );
}
