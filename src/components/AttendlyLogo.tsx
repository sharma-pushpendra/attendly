import React from 'react';

interface AttendlyLogoProps {
  size?: number;
  className?: string;
}

export const AttendlyLogo: React.FC<AttendlyLogoProps> = ({
  size = 40,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Attendly logo"
    >
      <rect width="64" height="64" rx="18" fill="#1E2A5E" />
      <rect
        x="13"
        y="16"
        width="38"
        height="34"
        rx="8"
        stroke="#E0E7FF"
        strokeWidth="3"
      />
      <path
        d="M22 12V20M42 12V20"
        stroke="#A5B4FC"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M13 26H51"
        stroke="#6366F1"
        strokeWidth="2.5"
      />
      <path
        d="M23.5 37.5L29.5 43.5L41.5 31.5"
        stroke="#4ADE80"
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
