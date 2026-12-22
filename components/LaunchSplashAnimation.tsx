import React, { useEffect, useRef, useState } from 'react';

export type LaunchSplashPhase = 'entering' | 'revealing' | 'done';

interface LaunchSplashAnimationProps {
  /** True once initial auth check has resolved (keeps splash up smoothly if still loading). */
  isReady: boolean;
  /** Called whenever splash phase changes so parent can drive the circular portal reveal. */
  onPhaseChange: (phase: LaunchSplashPhase) => void;
}

const MIN_BEAT_MS = 1350;
const SKIP_MIN_MS = 450;
const MAX_WAIT_MS = 3800;
const REVEAL_DURATION_MS = 740;

/**
 * Custom branded launch animation & iris-portal transition for Universal Billing System.
 * Plays smoothly over the native Android splash, orbiting around ./icon.png before opening
 * the live app outward from the center of the globe.
 */
export const LaunchSplashAnimation: React.FC<LaunchSplashAnimationProps> = ({
  isReady,
  onPhaseChange,
}) => {
  const [phase, setPhase] = useState<LaunchSplashPhase>('entering');
  const [minBeatDone, setMinBeatDone] = useState(false);
  const [forceReady, setForceReady] = useState(false);
  const mountTimeRef = useRef<number>(Date.now());
  const skipTimerRef = useRef<number | null>(null);
  const revealTimerRef = useRef<number | null>(null);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Minimum signature beat timer + safety max-wait failsafe
  useEffect(() => {
    const beatDelay = reducedMotion ? 400 : MIN_BEAT_MS;
    const beatTimer = window.setTimeout(() => setMinBeatDone(true), beatDelay);
    const safetyTimer = window.setTimeout(() => setForceReady(true), MAX_WAIT_MS);

    return () => {
      window.clearTimeout(beatTimer);
      window.clearTimeout(safetyTimer);
      if (skipTimerRef.current) window.clearTimeout(skipTimerRef.current);
      if (revealTimerRef.current) window.clearTimeout(revealTimerRef.current);
    };
  }, [reducedMotion]);

  // Transition from 'entering' -> 'revealing' -> 'done'
  useEffect(() => {
    if (phase !== 'entering') return;
    if (!minBeatDone) return;
    if (!isReady && !forceReady) return;

    setPhase('revealing');
    onPhaseChange('revealing');

    const exitDuration = reducedMotion ? 260 : REVEAL_DURATION_MS;
    revealTimerRef.current = window.setTimeout(() => {
      setPhase('done');
      onPhaseChange('done');
    }, exitDuration);
  }, [phase, minBeatDone, isReady, forceReady, onPhaseChange, reducedMotion]);

  const handleEarlyTap = () => {
    if (phase !== 'entering') return;
    const elapsed = Date.now() - mountTimeRef.current;
    if (elapsed >= SKIP_MIN_MS) {
      setMinBeatDone(true);
    } else if (!skipTimerRef.current) {
      skipTimerRef.current = window.setTimeout(() => {
        setMinBeatDone(true);
      }, SKIP_MIN_MS - elapsed);
    }
  };

  if (phase === 'done') return null;

  const isRevealing = phase === 'revealing';

  return (
    <>
      {/* Main Branded Splash Stage (behind expanding app portal during 'revealing') */}
      <div
        onClick={handleEarlyTap}
        aria-hidden="true"
        className={`fixed inset-0 z-[9990] flex flex-col items-center justify-center overflow-hidden bg-white select-none ${
          isRevealing ? 'ubs-splash-backdrop-exit pointer-events-none' : ''
        }`}
      >
        {/* Soft blueprint ledger grid that fades outward radially */}
        <div className="pointer-events-none absolute inset-0 ubs-ledger-grid opacity-0 ubs-fade-grid" />

        {/* Ambient radial glows matching Universal Billing System brand colors */}
        <div
          className="pointer-events-none absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 h-80 w-80 rounded-full ubs-aura-breathe"
          style={{
            background:
              'radial-gradient(circle, rgba(14,165,233,0.18) 0%, rgba(29,78,216,0.08) 45%, rgba(255,255,255,0) 72%)',
          }}
        />

        {/* Center Logo & Orbital Choreography positioned at 44% viewport height */}
        <div
          className={`relative -mt-10 flex flex-col items-center justify-center ${
            isRevealing ? 'ubs-logo-launch-pop' : ''
          }`}
        >
          <div className="relative flex items-center justify-center w-64 h-64 sm:w-72 sm:h-72">
            {/* Tilted Vector Orbital Tracks */}
            <svg
              viewBox="0 0 280 280"
              className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="ubsOrbitPrimary" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.95" />
                  <stop offset="55%" stopColor="#0284c7" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#062863" stopOpacity="0.15" />
                </linearGradient>
                <linearGradient id="ubsOrbitSecondary" x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#062863" stopOpacity="0.35" />
                  <stop offset="50%" stopColor="#0ea5e9" stopOpacity="0.7" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Outer dashed precision ring */}
              <g className="ubs-ring-spin-slow" style={{ transformOrigin: '140px 140px' }}>
                <circle
                  cx="140"
                  cy="140"
                  r="116"
                  fill="none"
                  stroke="#bae6fd"
                  strokeWidth="1.25"
                  strokeDasharray="4 10"
                />
              </g>

              {/* Angled primary orbital swoosh matching the logo angle */}
              <g transform="rotate(-16 140 140)">
                <ellipse
                  cx="140"
                  cy="140"
                  rx="126"
                  ry="54"
                  fill="none"
                  stroke="url(#ubsOrbitPrimary)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  className="ubs-orbit-draw"
                />
                {/* Satellite node riding orbit */}
                <circle r="4.5" fill="#0ea5e9">
                  <animateMotion
                    dur="2.4s"
                    repeatCount="indefinite"
                    path="M 14,140 A 126,54 0 1,0 266,140 A 126,54 0 1,0 14,140"
                  />
                </circle>
              </g>

              {/* Counter-angled secondary ring */}
              <g transform="rotate(14 140 140)">
                <ellipse
                  cx="140"
                  cy="140"
                  rx="114"
                  ry="44"
                  fill="none"
                  stroke="url(#ubsOrbitSecondary)"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  className="ubs-orbit-draw-delayed"
                />
              </g>
            </svg>

            {/* Floating micro-accent badges */}
            <div className="pointer-events-none absolute top-5 right-7 flex h-7 w-7 items-center justify-center rounded-full bg-sky-50 border border-sky-200/80 text-[#0284c7] text-xs font-bold shadow-sm ubs-float-chip-1">
              ₹
            </div>
            <div className="pointer-events-none absolute bottom-10 left-5 flex h-6 w-6 items-center justify-center rounded-lg bg-blue-50 border border-blue-200/80 text-[#062863] text-[10px] font-bold shadow-sm ubs-float-chip-2">
              %
            </div>

            {/* Central Logo Card with metallic glint sweep */}
            <div className="relative flex items-center justify-center w-44 h-44 sm:w-48 sm:h-48 rounded-3xl bg-white/95 shadow-[0_18px_48px_-14px_rgba(6,40,99,0.22)] ring-1 ring-slate-200/80 overflow-hidden ubs-logo-spring">
              <img
                src="./icon.png"
                alt="Universal Billing System"
                className="w-36 h-36 sm:w-40 sm:h-40 object-contain select-none"
                draggable={false}
              />
              {/* Diagonal light sheen sweep across the logo */}
              <div className="pointer-events-none absolute inset-0 ubs-logo-sheen" />
            </div>
          </div>

          {/* Tagline & slim initialization beam */}
          <div className="mt-4 flex flex-col items-center gap-3 ubs-tagline-rise">
            <span className="inline-flex items-center gap-2 rounded-full bg-slate-900/5 px-3.5 py-1 text-[10px] font-semibold tracking-[0.2em] text-[#062863] uppercase border border-slate-200/80">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-500 animate-pulse" />
              Smart Invoicing &bull; GST &bull; Analytics
            </span>

            <div className="h-1 w-36 overflow-hidden rounded-full bg-slate-200/80">
              <div className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#062863] via-[#0284c7] to-[#38bdf8] ubs-progress-beam" />
            </div>
          </div>
        </div>
      </div>

      {/* Expanding Iris Shockwave Ring riding the edge of the opening app portal */}
      {isRevealing && !reducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
        >
          <div className="ubs-portal-ring" />
        </div>
      )}
    </>
  );
};
