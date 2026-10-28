export function BrandMark({ className = '', size = 34 }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="1" y="1" width="34" height="34" rx="10" fill="currentColor" opacity=".13" />
      <path d="m14 12-6 6 6 6M22 12l6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m20 10-4 16" stroke="var(--brand-cyan)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="18" cy="18" r="16.5" stroke="currentColor" opacity=".55" />
    </svg>
  );
}

export default function Brand({ className = '', markSize = 34, tagline = false }) {
  return (
    <span className={className}>
      <BrandMark size={markSize} />
      <span className="brand-wordmark">Compile<span className="brand-x">X</span>
        {tagline && <small className="brand-tagline">Code. Compete. Collaborate.</small>}
      </span>
    </span>
  );
}
