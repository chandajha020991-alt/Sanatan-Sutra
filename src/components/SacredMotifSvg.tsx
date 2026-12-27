import { useState } from 'react';
import type { MotifId } from '../types';

interface MotifProps {
  motif: MotifId;
  className?: string;
}

export function SacredMotifIcon({ motif, className = 'w-8 h-8 shrink-0 text-dark-primary' }: MotifProps) {
  switch (motif) {
    case 'sri-yantra':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeWidth="1" />
          <polygon points="20,6 32,27 8,27" fill="none" stroke="currentColor" strokeWidth="1" />
          <polygon points="20,34 32,13 8,13" fill="none" stroke="currentColor" strokeWidth="1" />
        </svg>
      );
    case 'bindu-grid':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="20" cy="20" r="9" fill="none" stroke="currentColor" strokeWidth="1" />
          <line x1="20" y1="4" x2="20" y2="36" stroke="currentColor" strokeWidth="1" />
          <line x1="4" y1="20" x2="36" y2="20" stroke="currentColor" strokeWidth="1" />
        </svg>
      );
    case 'surya-halo':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <polygon points="20,4 36,20 20,36 4,20" fill="none" stroke="currentColor" strokeWidth="1" />
          <rect x="11" y="11" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="20" cy="20" r="3" fill="none" stroke="currentColor" strokeWidth="1" />
        </svg>
      );
    case 'padma-line':
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="15" fill="none" stroke="currentColor" strokeWidth="1" />
          <path d="M20 5 Q28 20 20 35 Q12 20 20 5 Z" fill="none" stroke="currentColor" strokeWidth="1" />
          <path d="M5 20 Q20 28 35 20 Q20 12 5 20 Z" fill="none" stroke="currentColor" strokeWidth="1" />
        </svg>
      );
  }
}

export function HeroGeometryIcon({ className = 'w-12 h-12 shrink-0 text-dark-primary' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="1" strokeOpacity="0.45" />
      <polygon points="32,8 53,44 11,44" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <polygon points="32,56 53,20 11,20" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="32" cy="32" r="4" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function PantheonConcentricIcon({ className = 'w-9 h-9 shrink-0 text-dark-primary' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeWidth="1" />
      <circle cx="20" cy="20" r="8" fill="none" stroke="currentColor" strokeWidth="1" />
      <circle cx="20" cy="20" r="2" fill="currentColor" />
    </svg>
  );
}

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackMotif?: MotifId;
  loading?: 'eager' | 'lazy';
}

export function ImageWithFallback({
  src,
  alt,
  className = '',
  fallbackLabel = 'Sanatan Sutra',
  fallbackMotif = 'bindu-grid',
  loading = 'eager',
}: ImageWithFallbackProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-dark-surface-container-lowest via-dark-surface-container-low to-dark-surface-container text-dark-primary border-b border-dark-outline-variant ${className}`}
      >
        <SacredMotifIcon motif={fallbackMotif} className="w-10 h-10 text-dark-primary opacity-80" />
        <span className="font-label text-label-sm text-dark-on-surface-variant px-2 text-center truncate max-w-full">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="sync"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
