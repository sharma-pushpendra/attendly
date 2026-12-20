import React from 'react';

interface AttendlyLogoProps {
  size?: number;
  className?: string;
}

export const AttendlyLogo: React.FC<AttendlyLogoProps> = ({
  size = 40,
  className = '',
}) => (
  <img
    src="/icon-192.png"
    alt="Attendly"
    width={size}
    height={size}
    className={`rounded-2xl object-cover select-none ${className}`}
    draggable={false}
  />
);
