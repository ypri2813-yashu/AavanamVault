export function AavanamLogo({ size = 36, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M20 3.5L7 8.5V18.8C7 27.1 12.55 34.45 20 36.5C27.45 34.45 33 27.1 33 18.8V8.5L20 3.5Z"
        fill="#1D4ED8"
      />
      <path
        d="M20 5.5L9 9.75V18.8C9 25.95 13.75 32.3 20 34.25C26.25 32.3 31 25.95 31 18.8V9.75L20 5.5Z"
        fill="#3B82F6"
      />
      <path
        d="M14.5 12.5C14.5 11.67 15.17 11 16 11H21.75L25.5 14.75V25.5C25.5 26.33 24.83 27 24 27H16C15.17 27 14.5 26.33 14.5 25.5V12.5Z"
        fill="#FFFFFF"
      />
      <path d="M21.5 11V14.75H25.25L21.5 11Z" fill="#93C5FD" />
      <rect x="17" y="17.25" width="6" height="1.6" rx="0.8" fill="#1D4ED8" />
      <rect x="17" y="20.5" width="4.5" height="1.6" rx="0.8" fill="#93C5FD" />
    </svg>
  );
}
