import Link from "next/link";

export function LogoMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`logo-mark ${className}`}
      aria-hidden="true"
    >
      {/* small spark above the C */}
      <path d="M37.6 5.2 Q38 8.3 41.1 8.7 Q38 9.1 37.6 12.2 Q37.2 9.1 34.1 8.7 Q37.2 8.3 37.6 5.2Z" fill="#F4A23C" />
      <circle cx="42.2" cy="13.4" r="1.15" fill="#F4A23C" />
      {/* bold C: its lower curve flows into the book spine */}
      <path
        d="M33.4 14.4C30.7 11.6 27.2 10 23.1 10C15.3 10 9 16.2 9 24C9 28.5 11.2 32.4 14.6 34.8"
        stroke="currentColor"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* open book: left page is paper, right page edge is amber */}
      <path
        d="M24 34.8C19.4 32.6 14.2 32.4 9.2 34.1V40.2C14.2 38.5 19.4 38.7 24 41V34.8Z"
        className="logo-page"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M24 34.8C28.6 32.6 33.8 32.4 38.8 34.1V40.2C33.8 38.5 28.6 38.7 24 41V34.8Z"
        fill="#F4A23C"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M24 35.2V40.4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M14.2 37.2C16.6 36.7 19 36.9 21.2 37.7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity=".35" />
      <path d="M33.8 37.2C31.4 36.7 29 36.9 26.8 37.7" stroke="#1B2A4A" strokeWidth="1.3" strokeLinecap="round" opacity=".45" />
    </svg>
  );
}

export default function Logo({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  return (
    <Link href="/" className={`logo ${className}`} aria-label="CurioRead home">
      <LogoMark size={compact ? 34 : 40} />
      {!compact && (
        <span className="logo-word">
          Curio<span>Read</span>
        </span>
      )}
    </Link>
  );
}
