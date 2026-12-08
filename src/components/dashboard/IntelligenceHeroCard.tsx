import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';

interface IntelligenceHeroCardProps {
  primaryInsight: string;
  secondaryInsights: string[];
  signalCountLabel: string;
  onExplore: () => void;
}

export function IntelligenceHeroCard({
  primaryInsight,
  secondaryInsights,
  signalCountLabel,
  onExplore,
}: IntelligenceHeroCardProps) {
  return (
    <button
      type="button"
      onClick={onExplore}
      className="group relative w-full h-full min-h-[370px] overflow-hidden rounded-2xl border border-white/[0.1] bg-[#191626] text-left p-6 flex flex-col justify-between shadow-xl shadow-black/35 hover:border-[#A78BFA]/45 transition-all"
    >
      {/* Atmospheric Gradient Glows */}
      <div
        className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-[#8B5CF6]/25 blur-3xl animate-ambient-soft"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#67E8F9]/12 blur-3xl"
        aria-hidden="true"
      />

      {/* Abstract 3D-Inspired Layered Flowing SVG Artwork */}
      <div
        className="pointer-events-none relative mx-auto my-2 w-full max-w-[340px] h-44 sm:h-48 flex items-center justify-center animate-float-slow"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 400 230"
          className="w-full h-full drop-shadow-[0_18px_35px_rgba(139,92,246,0.38)]"
          fill="none"
        >
          <defs>
            <linearGradient id="ribbonViolet" x1="20" y1="30" x2="360" y2="200" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.95" />
              <stop offset="38%" stopColor="#A78BFA" stopOpacity="0.95" />
              <stop offset="72%" stopColor="#EC4899" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#FB923C" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id="ribbonLavender" x1="370" y1="20" x2="40" y2="210" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#C4B5FD" stopOpacity="0.9" />
              <stop offset="50%" stopColor="#8B5CF6" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.7" />
            </linearGradient>
            <linearGradient id="ribbonWarm" x1="80" y1="190" x2="320" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FB923C" stopOpacity="0.85" />
              <stop offset="45%" stopColor="#F472B6" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#A78BFA" stopOpacity="0.9" />
            </linearGradient>
            <radialGradient id="coreAura" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#C4B5FD" stopOpacity="0.45" />
              <stop offset="65%" stopColor="#8B5CF6" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#191626" stopOpacity="0" />
            </radialGradient>
          </defs>

          <circle cx="200" cy="115" r="95" fill="url(#coreAura)" />

          {/* Back flowing wave */}
          <path
            d="M38 145C68 62 152 24 235 58C302 85 338 35 368 82C388 114 358 176 292 184C215 194 178 128 112 152C68 168 25 180 38 145Z"
            fill="url(#ribbonLavender)"
            opacity="0.48"
          />

          {/* Middle twisted torus ribbon */}
          <path
            d="M52 108C92 42 188 42 238 102C282 155 342 142 358 92C368 60 326 30 278 48C218 70 198 158 128 168C72 176 32 142 52 108Z"
            stroke="url(#ribbonViolet)"
            strokeWidth="22"
            strokeLinecap="round"
            opacity="0.92"
          />

          {/* Foreground warm-lavender fold */}
          <path
            d="M84 156C128 198 212 186 254 128C290 78 338 88 346 124C352 154 310 194 246 184C182 174 146 104 94 114C66 120 62 135 84 156Z"
            fill="url(#ribbonWarm)"
            opacity="0.72"
          />

          {/* Fine vector highlight curves */}
          <path
            d="M66 104C112 50 186 58 232 106C274 150 328 140 346 98"
            stroke="#F5F3FF"
            strokeOpacity="0.45"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Ambient particles */}
          <circle cx="72" cy="54" r="2.5" fill="#67E8F9" opacity="0.85" />
          <circle cx="332" cy="44" r="2" fill="#FB923C" opacity="0.8" />
          <circle cx="352" cy="174" r="2.5" fill="#C4B5FD" opacity="0.8" />
          <circle cx="56" cy="182" r="1.8" fill="#F472B6" opacity="0.75" />
          <circle cx="204" cy="24" r="2" fill="#A78BFA" opacity="0.7" />
        </svg>
      </div>

      {/* Title & Real-Time Insight Copy */}
      <div className="relative z-10 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#67E8F9]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>SIGNAL → UNDERSTAND → ACT → LEARN</span>
          </span>
          <span className="font-mono text-[11px] text-[#A6A1B5]">{signalCountLabel}</span>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F5F3FF]">
            Campus Intelligence
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#A6A1B5]">
            Empowering Smarter Campuses with Intelligent Insights
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#17161F]/80 backdrop-blur-md p-3.5 space-y-1.5">
          <p className="text-xs sm:text-sm font-medium text-[#F5F3FF]">{primaryInsight}</p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-[11px] text-[#A6A1B5] truncate">
              {secondaryInsights.join(' · ')}
            </p>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#C4B5FD] group-hover:text-[#F5F3FF] transition-colors whitespace-nowrap shrink-0">
              <span>Inspect Engine</span>
              <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}
