export function IconViewport3D({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M12 12L20 7.5M12 12L4 7.5M12 12V21"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.7"
      />
    </svg>
  );
}

export function IconDualRig({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="2.5" y="6.5" width="13" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M15.5 10.5L21 7.5V16.5L15.5 13.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="9" cy="12" r="2" stroke="currentColor" strokeWidth="1.4" opacity="0.75" />
    </svg>
  );
}

export function IconAutoDof({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.4" opacity="0.75" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function IconBezier({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 18C10 18 14 6 20 6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <line x1="4" y1="18" x2="11" y2="18" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
      <line x1="20" y1="6" x2="13" y2="6" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
      <circle cx="11" cy="18" r="1.8" fill="currentColor" />
      <circle cx="13" cy="6" r="1.8" fill="currentColor" />
    </svg>
  );
}

export function IconLayouts3D({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="4" width="10" height="10" rx="2.2" stroke="currentColor" strokeWidth="1.5" />
      <rect
        x="10"
        y="10"
        width="10"
        height="10"
        rx="2.2"
        fill="#090a0e"
        fillOpacity="0.65"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function IconCloudSync({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M7.5 18H17A4 4 0 0 0 17.6 10.1A5.5 5.5 0 0 0 7 11.3A3.5 3.5 0 0 0 7.5 18Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
