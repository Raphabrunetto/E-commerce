"use client";

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showText?: boolean;
}

export function Logo({ className = "", size = "md", showText = true }: LogoProps) {
  const sizes = {
    sm: { icon: "w-8 h-8", text: "text-lg" },
    md: { icon: "w-10 h-10", text: "text-2xl" },
    lg: { icon: "w-16 h-16", text: "text-4xl" },
  };

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className={`${sizes[size].icon} relative`}>
        <svg
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-full"
        >
          <defs>
            <linearGradient id="logoGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" style={{ stopColor: "#a855f7", stopOpacity: 1 }} />
              <stop offset="100%" style={{ stopColor: "#06b6d4", stopOpacity: 1 }} />
            </linearGradient>
            <linearGradient id="logoGradient2" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" style={{ stopColor: "#06b6d4", stopOpacity: 1 }} />
              <stop offset="100%" style={{ stopColor: "#a855f7", stopOpacity: 1 }} />
            </linearGradient>
          </defs>

          <path
            d="M50 5 L85 25 L85 65 L50 85 L15 65 L15 25 Z"
            fill="url(#logoGradient)"
            opacity="0.2"
          />
          <path
            d="M50 5 L85 25 L85 65 L50 85 L15 65 L15 25 Z"
            stroke="url(#logoGradient)"
            strokeWidth="2"
            fill="none"
          />

          <g transform="translate(50, 50)">
            <path
              d="M -25 -8 Q -30 -8 -32 -5 L -35 5 Q -36 10 -32 12 L -22 12 Q -20 12 -20 10 L -20 -5 Q -20 -8 -22 -8 Z"
              fill="url(#logoGradient2)"
            />
            <path
              d="M 25 -8 Q 30 -8 32 -5 L 35 5 Q 36 10 32 12 L 22 12 Q 20 12 20 10 L 20 -5 Q 20 -8 22 -8 Z"
              fill="url(#logoGradient)"
            />
            <rect x="-20" y="-8" width="40" height="20" rx="3" fill="#1a1a1a" stroke="url(#logoGradient)" strokeWidth="1.5" />

            <g transform="translate(-12, 0)">
              <rect x="-1" y="-5" width="2" height="10" fill="url(#logoGradient)" rx="0.5" />
              <rect x="-5" y="-1" width="10" height="2" fill="url(#logoGradient)" rx="0.5" />
            </g>

            <g transform="translate(12, 0)">
              <circle cx="0" cy="-3" r="2" fill="url(#logoGradient2)" />
              <circle cx="3" cy="0" r="2" fill="url(#logoGradient2)" />
              <circle cx="0" cy="3" r="2" fill="url(#logoGradient2)" />
              <circle cx="-3" cy="0" r="2" fill="url(#logoGradient2)" />
            </g>

            <text
              x="0"
              y="2"
              fontSize="8"
              fontWeight="bold"
              fill="url(#logoGradient)"
              textAnchor="middle"
              fontFamily="Arial, sans-serif"
            >
              JN
            </text>
          </g>

          <path d="M 10 10 L 15 10 L 15 15" stroke="url(#logoGradient)" strokeWidth="2" fill="none" opacity="0.5" />
          <path d="M 90 10 L 85 10 L 85 15" stroke="url(#logoGradient)" strokeWidth="2" fill="none" opacity="0.5" />
          <path d="M 10 90 L 15 90 L 15 85" stroke="url(#logoGradient)" strokeWidth="2" fill="none" opacity="0.5" />
          <path d="M 90 90 L 85 90 L 85 85" stroke="url(#logoGradient)" strokeWidth="2" fill="none" opacity="0.5" />
        </svg>
      </div>

      {showText && (
        <div className="flex flex-col leading-none">
          <span
            className={`${sizes[size].text} bg-gradient-to-r from-purple-400 to-cyan-400 bg-clip-text tracking-tight text-transparent`}
          >
            CompreiNoJN
          </span>
          <span className="text-xs uppercase tracking-wider text-gray-400">Gaming Store</span>
        </div>
      )}
    </div>
  );
}
