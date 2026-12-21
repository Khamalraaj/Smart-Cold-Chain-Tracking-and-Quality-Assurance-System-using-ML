import React, { useState, useEffect } from 'react';
import './CryoSyncAppLoader.css';

export default function CryoSyncAppLoader({ onComplete }) {
  const [progress, setProgress] = useState(0);
  const [isOpening, setIsOpening] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);

  useEffect(() => {
    // 1. Lock scroll during loading
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // 2. Preload fonts if supported
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.catch(() => {});
    }

    // 3. Smooth progressive loading driving the truck across the screen
    let current = 0;
    const interval = setInterval(() => {
      let increment = 1.4;
      if (current < 20) increment = 2.0;
      else if (current < 70) increment = 1.4;
      else if (current < 92) increment = 1.2;
      else increment = 2.2;

      current = Math.min(100, current + increment);
      setProgress(current);

      if (current >= 100) {
        clearInterval(interval);

        // Pause briefly at 100% so the user sees the completed arrival, then split horizontally along the line!
        setTimeout(() => {
          setIsOpening(true);

          // After doors slide open top & bottom (850ms), unmount
          setTimeout(() => {
            setIsCompleted(true);
            document.body.style.overflow = prevOverflow || '';
            if (onComplete) onComplete();
          }, 880);
        }, 220);
      }
    }, 28);

    return () => {
      clearInterval(interval);
      document.body.style.overflow = prevOverflow || '';
    };
  }, [onComplete]);

  if (isCompleted) return null;

  // Truck horizontal position: starts at 4vw and travels smoothly to ~78vw at 100%
  const truckLeftPos = `calc(3vw + ${progress * 0.76}vw)`;

  return (
    <div
      className={`app-loader-container ${isOpening ? 'is-opening' : ''}`}
      aria-live="polite"
      aria-busy={!isOpening}
    >
      {/* ── Top Half Door (Slides UP on complete) ── */}
      <div className="app-loader-door-top" />

      {/* ── Bottom Half Door (Slides DOWN on complete) ── */}
      <div className="app-loader-door-bottom">
        {/* Monospace 3-digit counter in bottom-left corner like Image 1 */}
        <div className="loader-bottom-left-counter">
          <span className="loader-counter-digits">
            {String(Math.round(progress)).padStart(3, '0')}
          </span>
        </div>
      </div>

      {/* ── The Center Horizontal Road Line (The exact seam where doors split) ── */}
      <div className={`loader-center-road-stage ${isOpening ? 'road-opening' : ''}`}>
        
        {/* Traversed solid road trail behind the truck */}
        <div
          className="loader-road-solid-trail"
          style={{ width: truckLeftPos }}
        />

        {/* Full-width dashed road line across the entire screen */}
        <div className="loader-road-dashed-track" />

        {/* Far-right label on the road line: EN ROUTE TO DESTINATION » */}
        <div className="loader-cut-label">
          <span>EN ROUTE TO DESTINATION</span>
          <span className="loader-cut-arrow">»</span>
        </div>

        {/* ── The Refrigerated Delivery Truck (Moves smoothly on the road) ── */}
        <div
          className="loader-truck-traveler"
          style={{ left: truckLeftPos }}
        >
          {/* Animated Tire Smoke Emitter behind the rear wheels */}
          <div className="tire-smoke-emitter" aria-hidden="true">
            <div className="smoke-puff smoke-puff-1" />
            <div className="smoke-puff smoke-puff-2" />
            <div className="smoke-puff smoke-puff-3" />
            <div className="smoke-puff smoke-puff-4" />
            <div className="smoke-puff smoke-puff-5" />
          </div>

          {/* Clean High-Resolution Reefer Truck SVG */}
          <svg
            viewBox="0 0 256 120"
            className="loader-truck-svg"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="CryoSync Refrigerated Transport Truck"
          >
            <defs>
              <linearGradient id="truckWindshield" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                <stop offset="45%" stopColor="#bae6fd" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#0284c7" stopOpacity="0.95" />
              </linearGradient>

              <linearGradient id="truckTrailer" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="85%" stopColor="#f8fafc" />
                <stop offset="100%" stopColor="#e2e8f0" />
              </linearGradient>

              <linearGradient id="truckCab" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#f1f5f9" />
              </linearGradient>

              <linearGradient id="headlightBeam" x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
                <stop offset="40%" stopColor="#fef08a" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
              </linearGradient>

              <filter id="truckShadow" x="-5%" y="-5%" width="110%" height="120%">
                <feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity="0.25" />
              </filter>
            </defs>

            {/* Headlight illumination beam shooting forward */}
            <polygon
              points="244,83 315,65 315,105 244,91"
              fill="url(#headlightBeam)"
              className="truck-headlight-cone"
            />

            {/* Chassis & Body Group with road suspension bounce */}
            <g className="truck-body-suspension" filter="url(#truckShadow)">
              {/* Under-chassis shadow line */}
              <rect x="12" y="93" width="224" height="4" rx="2" fill="rgba(0,0,0,0.35)" />

              {/* 1. Refrigeration Chiller Unit (Front of trailer) */}
              <path
                d="M 152 28 L 165 28 C 167 28 169 30 169 32 L 169 58 C 169 60 167 62 165 62 L 152 62 Z"
                fill="#334155"
              />
              <line x1="155" y1="35" x2="166" y2="35" stroke="#94a3b8" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="155" y1="41" x2="166" y2="41" stroke="#94a3b8" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="155" y1="47" x2="166" y2="47" stroke="#94a3b8" strokeWidth="1.8" strokeLinecap="round" />
              {/* Cold active pulsing cyan indicator */}
              <circle cx="162" cy="54" r="2.8" fill="#38bdf8" className="chiller-led-glow" />

              {/* 2. Main Reefer Trailer Body */}
              <rect
                x="12"
                y="20"
                width="142"
                height="72"
                rx="4"
                fill="url(#truckTrailer)"
                stroke="#171513"
                strokeWidth="2.5"
              />

              {/* Trailer top and bottom edge fairings */}
              <line x1="13" y1="25" x2="153" y2="25" stroke="#cbd5e1" strokeWidth="2" />
              <line x1="13" y1="87" x2="153" y2="87" stroke="#cbd5e1" strokeWidth="2" />

              {/* CryoSync Red Livery Band */}
              <rect x="13" y="66" width="140" height="9" fill="#df342f" />

              {/* Snowflake Emblem on Trailer */}
              <g transform="translate(30, 42) scale(0.85)">
                <line x1="12" y1="2" x2="12" y2="22" stroke="#df342f" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="2" y1="12" x2="22" y2="12" stroke="#df342f" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="5" y1="5" x2="19" y2="19" stroke="#df342f" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="19" y1="5" x2="5" y2="19" stroke="#df342f" strokeWidth="2.2" strokeLinecap="round" />
                <polyline points="10 4 12 2 14 4" stroke="#df342f" strokeWidth="1.8" fill="none" strokeLinecap="round" />
                <polyline points="10 20 12 22 14 20" stroke="#df342f" strokeWidth="1.8" fill="none" strokeLinecap="round" />
              </g>

              {/* Brand Text on Trailer */}
              <text
                x="56"
                y="48"
                fontFamily="'Inter', sans-serif"
                fontWeight="900"
                fontSize="11"
                fill="#171513"
                letterSpacing="0.4"
              >
                CRYO<tspan fill="#df342f">SYNC</tspan>
              </text>
              <text
                x="56"
                y="58"
                fontFamily="'Space Mono', monospace"
                fontWeight="700"
                fontSize="5.5"
                fill="#64748b"
                letterSpacing="0.8"
              >
                COLD-CHAIN TELEMETRY
              </text>

              {/* Trailer under-box fuel tank */}
              <rect x="62" y="82" width="38" height="11" rx="2" fill="#475569" stroke="#171513" strokeWidth="1.5" />
              {/* Rear mudguard */}
              <rect x="8" y="78" width="5" height="16" rx="1" fill="#171513" />

              {/* 3. Aerodynamic Tractor Cab */}
              <path
                d="M 166 42 
                   C 174 29 188 28 206 29 
                   C 215 29 221 34 224 42 
                   L 233 58 
                   C 238 65 243 71 245 77 
                   L 246 91 
                   C 246 93 244 94 241 94 
                   L 166 94 Z"
                fill="url(#truckCab)"
                stroke="#171513"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />

              {/* Cab Windshield */}
              <path
                d="M 207 36 L 223 46 L 230 60 L 198 60 L 198 38 Z"
                fill="url(#truckWindshield)"
                stroke="#171513"
                strokeWidth="1.8"
              />

              {/* Driver Side Window */}
              <path
                d="M 174 44 L 194 44 L 194 60 L 174 60 Z"
                fill="url(#truckWindshield)"
                stroke="#171513"
                strokeWidth="1.5"
              />

              {/* Cab Door Handle */}
              <rect x="175" y="66" width="6" height="2" rx="1" fill="#334155" />

              {/* Front Headlight Assembly */}
              <path d="M 242 78 L 247 80 L 247 89 L 240 89 Z" fill="#fef08a" stroke="#171513" strokeWidth="1.5" />
              <circle cx="244" cy="85" r="2.5" fill="#ffffff" />

              {/* Front Bumper & Lower Grille */}
              <rect x="238" y="89" width="9" height="5" rx="1" fill="#334155" stroke="#171513" strokeWidth="1.5" />
              <line x1="234" y1="74" x2="242" y2="74" stroke="#94a3b8" strokeWidth="1.5" />
              <line x1="235" y1="78" x2="241" y2="78" stroke="#94a3b8" strokeWidth="1.5" />

              {/* Side Mirror */}
              <rect x="219" y="46" width="3" height="13" rx="1" fill="#171513" />
              <line x1="217" y1="52" x2="219" y2="52" stroke="#171513" strokeWidth="1.5" />
            </g>

            {/* 4. Actively Spinning Wheels */}
            {/* Wheel 1: Rear-most Dual */}
            <g className="truck-wheel wheel-1" transform="translate(36, 96)">
              <circle cx="0" cy="0" r="15" fill="#171513" stroke="#0f172a" strokeWidth="2.5" />
              <circle cx="0" cy="0" r="9.5" fill="#e2e8f0" stroke="#475569" strokeWidth="1.5" />
              <g className="spinning-rim">
                <circle cx="0" cy="0" r="3.8" fill="#171513" />
                <line x1="0" y1="-9" x2="0" y2="9" stroke="#64748b" strokeWidth="1.8" />
                <line x1="-9" y1="0" x2="9" y2="0" stroke="#64748b" strokeWidth="1.8" />
                <circle cx="0" cy="0" r="1.6" fill="#df342f" />
              </g>
            </g>

            {/* Wheel 2: Middle Dual */}
            <g className="truck-wheel wheel-2" transform="translate(73, 96)">
              <circle cx="0" cy="0" r="15" fill="#171513" stroke="#0f172a" strokeWidth="2.5" />
              <circle cx="0" cy="0" r="9.5" fill="#e2e8f0" stroke="#475569" strokeWidth="1.5" />
              <g className="spinning-rim">
                <circle cx="0" cy="0" r="3.8" fill="#171513" />
                <line x1="0" y1="-9" x2="0" y2="9" stroke="#64748b" strokeWidth="1.8" />
                <line x1="-9" y1="0" x2="9" y2="0" stroke="#64748b" strokeWidth="1.8" />
                <circle cx="0" cy="0" r="1.6" fill="#df342f" />
              </g>
            </g>

            {/* Wheel 3: Front Cab Steer */}
            <g className="truck-wheel wheel-3" transform="translate(213, 96)">
              <circle cx="0" cy="0" r="15" fill="#171513" stroke="#0f172a" strokeWidth="2.5" />
              <circle cx="0" cy="0" r="9.5" fill="#e2e8f0" stroke="#475569" strokeWidth="1.5" />
              <g className="spinning-rim">
                <circle cx="0" cy="0" r="3.8" fill="#171513" />
                <line x1="0" y1="-9" x2="0" y2="9" stroke="#64748b" strokeWidth="1.8" />
                <line x1="-9" y1="0" x2="9" y2="0" stroke="#64748b" strokeWidth="1.8" />
                <circle cx="0" cy="0" r="1.6" fill="#df342f" />
              </g>
            </g>
          </svg>
        </div>

      </div>
    </div>
  );
}
