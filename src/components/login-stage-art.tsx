"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { ThemeMode } from "@/components/theme-toggle";

/** Brand stage art — full light/dark palettes + subtle pointer interactivity. */
export function LoginStageArt({
  className,
  accent = "#fb923c",
  mode = "light",
}: {
  className?: string;
  accent?: string;
  mode?: ThemeMode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [pointer, setPointer] = useState({ x: 0.55, y: 0.4 });
  const isDark = mode === "dark";

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    function onMove(event: PointerEvent) {
      const rect = el!.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      setPointer({
        x: Math.min(1, Math.max(0, x)),
        y: Math.min(1, Math.max(0, y)),
      });
    }

    function onLeave() {
      setPointer({ x: 0.55, y: 0.4 });
    }

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  const parallaxX = (pointer.x - 0.5) * 28;
  const parallaxY = (pointer.y - 0.5) * 22;
  const glowX = 40 + pointer.x * 40;
  const glowY = 20 + pointer.y * 35;

  const bg = isDark
    ? `radial-gradient(ellipse at ${glowX}% ${glowY}%, ${accent}40 0%, transparent 52%), radial-gradient(ellipse at 18% 82%, rgba(255,255,255,0.05) 0%, transparent 42%), linear-gradient(165deg, #1a120e 0%, #0c0a09 52%, #050505 100%)`
    : `radial-gradient(ellipse at ${glowX}% ${glowY}%, ${accent}55 0%, transparent 48%), radial-gradient(ellipse at 15% 85%, #fff7ed 0%, transparent 40%), linear-gradient(160deg, #fff8f1 0%, #f3e7db 48%, #e8d5c4 100%)`;

  const ring = isDark ? "rgba(255,255,255,0.08)" : "rgba(120,53,15,0.12)";
  const ringAccent = isDark ? `${accent}33` : `${accent}55`;
  const nodeAlt = isDark ? "#e7e5e4" : "#44403c";
  const link = isDark ? "rgba(255,255,255,0.14)" : "rgba(68,64,60,0.18)";
  const softCircle = isDark ? "rgba(255,255,255,0.08)" : "rgba(68,64,60,0.12)";
  const uid = isDark ? "dark" : "light";

  return (
    <div
      ref={rootRef}
      className={cn(
        "relative h-full w-full overflow-hidden transition-[background] duration-500",
        className,
      )}
    >
      <div
        aria-hidden
        className="absolute inset-0 transition-opacity duration-500"
        style={{ background: bg }}
      />

      {/* Soft grid for depth */}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 opacity-[0.35] transition-opacity duration-500",
          isDark ? "opacity-[0.18]" : "opacity-[0.28]",
        )}
        style={{
          backgroundImage: isDark
            ? "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)"
            : "linear-gradient(rgba(120,53,15,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(120,53,15,0.06) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          maskImage: "radial-gradient(ellipse at 60% 40%, black 20%, transparent 75%)",
        }}
      />

      <div
        aria-hidden
        className="absolute left-1/2 top-[42%] h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 transition-transform duration-300 ease-out"
        style={{
          transform: `translate(calc(-50% + ${parallaxX * 0.35}px), calc(-50% + ${parallaxY * 0.35}px))`,
        }}
      >
        <div
          className="login-orbit h-full w-full rounded-full border transition-colors duration-500"
          style={{ borderColor: ring, animationDuration: "40s" }}
        />
      </div>
      <div
        aria-hidden
        className="absolute left-1/2 top-[42%] h-[20rem] w-[20rem] -translate-x-1/2 -translate-y-1/2 transition-transform duration-300 ease-out"
        style={{
          transform: `translate(calc(-50% + ${parallaxX * 0.55}px), calc(-50% + ${parallaxY * 0.55}px))`,
        }}
      >
        <div
          className="login-orbit h-full w-full rounded-full border transition-colors duration-500"
          style={{
            borderColor: ringAccent,
            animationDuration: "28s",
            animationDirection: "reverse",
          }}
        />
      </div>

      <svg
        viewBox="0 0 520 720"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute inset-0 h-full w-full transition-transform duration-300 ease-out"
        style={{
          transform: `translate3d(${parallaxX}px, ${parallaxY}px, 0)`,
        }}
        aria-hidden
      >
        <defs>
          <linearGradient id={`pro-glow-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity={isDark ? 0.55 : 0.7} />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`pro-line-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={accent} stopOpacity="0" />
            <stop offset="50%" stopColor={accent} stopOpacity={isDark ? 0.7 : 0.85} />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </linearGradient>
        </defs>

        <g className="login-float-a" opacity="0.95">
          <circle
            cx="260"
            cy="300"
            r="120"
            stroke={`url(#pro-glow-${uid})`}
            strokeWidth="1.25"
            fill="none"
          />
          <circle cx="260" cy="300" r="78" stroke={softCircle} strokeWidth="1" fill="none" />
          <circle cx="260" cy="300" r="36" fill={accent} opacity={isDark ? 0.22 : 0.18} />
          <circle
            cx="260"
            cy="300"
            r="14"
            fill={accent}
            opacity="0.9"
            className="holiday-mark"
          />
          <circle
            cx="260"
            cy="300"
            r="22"
            fill="none"
            stroke={accent}
            strokeOpacity="0.35"
            className="login-pulse-ring"
            style={{ transformOrigin: "260px 300px" }}
          />
        </g>

        <g stroke={link} strokeWidth="1">
          <path d="M140 180 L260 300 L380 180" fill="none" />
          <path d="M120 420 L260 300 L400 420" fill="none" />
        </g>
        {[
          [140, 180],
          [380, 180],
          [120, 420],
          [400, 420],
          [260, 150],
          [260, 460],
        ].map(([x, y], i) => (
          <circle
            key={`${x}-${y}`}
            cx={x}
            cy={y}
            r={i === 4 || i === 5 ? 7 : 6}
            fill={i % 2 === 0 ? accent : nodeAlt}
            opacity={0.8}
            className="login-chip"
            style={{ animationDelay: `${i * 90}ms` }}
          />
        ))}

        <line
          x1="80"
          y1="560"
          x2="440"
          y2="560"
          stroke={`url(#pro-line-${uid})`}
          strokeWidth="1"
        />
      </svg>

      <div
        aria-hidden
        className={cn(
          "login-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3",
          isDark
            ? "bg-gradient-to-r from-transparent via-white/[0.05] to-transparent"
            : "bg-gradient-to-r from-transparent via-white/50 to-transparent",
        )}
      />
    </div>
  );
}
