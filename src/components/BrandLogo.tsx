interface BrandLogoProps {
  variant?: 'dark' | 'light';
  showText?: boolean;
}

export function BrandLogo({ variant = 'light', showText = true }: BrandLogoProps) {
  const textColor = variant === 'dark' ? 'text-white' : 'text-[#0B172A]';
  const accentColor = variant === 'dark' ? 'text-cyan-400' : 'text-[#0891B2]';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="10" fill={variant === 'dark' ? '#11223D' : '#0B172A'} />
        <path
          d="M18 8.5V27.5M8.5 18H27.5"
          stroke="#06B6D4"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M11 19.5H14.5L16.3 14.5L19.4 22L21.4 17.5H25"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <span className={`font-display text-lg font-bold tracking-tight ${textColor}`}>
          Care Connect <span className={accentColor}>AI</span>
        </span>
      )}
    </span>
  );
}
