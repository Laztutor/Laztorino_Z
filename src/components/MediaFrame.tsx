import { useState } from 'react';
import { Newspaper } from 'lucide-react';

interface MediaFrameProps {
  src?: string;
  alt: string;
  category: string;
  title: string;
  className?: string;
  imgClassName?: string;
  hideFallbackText?: boolean;
}

export function MediaFrame({
  src,
  alt,
  category,
  title,
  className = '',
  imgClassName = '',
  hideFallbackText = false,
}: MediaFrameProps) {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={`relative flex flex-col justify-between overflow-hidden bg-slate-900 p-6 text-slate-200 dark:bg-[#111827] ${className}`}
        role="img"
        aria-label={alt}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#dc2626]/35 via-transparent to-[#2563eb]/25"
          aria-hidden="true"
        />
        {!hideFallbackText && (
          <>
            <div className="relative flex items-center justify-between text-xs font-medium tracking-wider uppercase text-slate-300">
              <span>{category}</span>
              <Newspaper className="h-4 w-4 opacity-70" aria-hidden="true" />
            </div>
            <p className="relative mt-6 line-clamp-3 font-serif text-lg font-semibold leading-snug text-white">
              {title}
            </p>
          </>
        )}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-zinc-100 dark:bg-zinc-900 ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setHasError(true)}
        className={`h-full w-full object-cover ${imgClassName}`}
      />
    </div>
  );
}
