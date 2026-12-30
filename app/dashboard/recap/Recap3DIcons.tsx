"use client";

import React from "react";

export function Icon3DSparklePrism({ className = "w-16 h-16" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="prismTop" x1="16" y1="8" x2="64" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#818CF8" />
          <stop offset="1" stopColor="#4F46E5" />
        </linearGradient>
        <linearGradient id="prismLeft" x1="14" y1="30" x2="40" y2="70" gradientUnits="userSpaceOnUse">
          <stop stopColor="#C7D2FE" />
          <stop offset="1" stopColor="#6366F1" />
        </linearGradient>
        <linearGradient id="prismRight" x1="40" y1="30" x2="66" y2="70" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4338CA" />
          <stop offset="1" stopColor="#312E81" />
        </linearGradient>
      </defs>
      <ellipse cx="40" cy="70" rx="22" ry="5" fill="#6366F1" fillOpacity="0.14" />
      <polygon points="40,10 66,28 40,44 14,28" fill="url(#prismTop)" />
      <polygon points="14,28 40,44 40,68 14,50" fill="url(#prismLeft)" />
      <polygon points="66,28 40,44 40,68 66,50" fill="url(#prismRight)" />
      <polygon points="40,10 53,19 40,27 27,19" fill="white" fillOpacity="0.28" />
      <circle cx="62" cy="14" r="3" fill="#F59E0B" />
      <circle cx="16" cy="18" r="2" fill="#38BDF8" />
    </svg>
  );
}

export function Icon3DDocumentStack({ className = "w-16 h-16" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="docBack" x1="20" y1="14" x2="66" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#BAE6FD" />
          <stop offset="1" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id="docFront" x1="14" y1="18" x2="58" y2="68" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E0F2FE" />
        </linearGradient>
      </defs>
      <ellipse cx="40" cy="71" rx="24" ry="5" fill="#0284C7" fillOpacity="0.12" />
      <rect x="24" y="12" width="38" height="48" rx="8" fill="url(#docBack)" transform="rotate(6 43 36)" />
      <rect x="16" y="16" width="38" height="48" rx="8" fill="url(#docFront)" stroke="#7DD3FC" strokeWidth="1.5" />
      <rect x="24" y="28" width="22" height="3.5" rx="1.75" fill="#0284C7" fillOpacity="0.85" />
      <rect x="24" y="36" width="18" height="3" rx="1.5" fill="#38BDF8" fillOpacity="0.7" />
      <rect x="24" y="43" width="14" height="3" rx="1.5" fill="#7DD3FC" />
      <circle cx="52" cy="54" r="10" fill="#0284C7" />
      <path d="M48 54.2L50.8 57L56.5 51.2" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Icon3DTrophyCube({ className = "w-16 h-16" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="bar1" x1="16" y1="36" x2="30" y2="64" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F5D0FE" />
          <stop offset="1" stopColor="#C084FC" />
        </linearGradient>
        <linearGradient id="bar2" x1="33" y1="16" x2="47" y2="64" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A855F7" />
          <stop offset="1" stopColor="#6D28D9" />
        </linearGradient>
        <linearGradient id="bar3" x1="50" y1="28" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F9A8D4" />
          <stop offset="1" stopColor="#EC4899" />
        </linearGradient>
      </defs>
      <ellipse cx="40" cy="70" rx="26" ry="5" fill="#9333EA" fillOpacity="0.12" />
      <rect x="16" y="38" width="14" height="26" rx="4.5" fill="url(#bar1)" />
      <rect x="33" y="18" width="14" height="46" rx="4.5" fill="url(#bar2)" />
      <rect x="50" y="30" width="14" height="34" rx="4.5" fill="url(#bar3)" />
      <rect x="35" y="20" width="4" height="14" rx="2" fill="white" fillOpacity="0.3" />
      <path d="M40 7L42 11.5L47 12L43.2 15.2L44.3 20L40 17.4L35.7 20L36.8 15.2L33 12L38 11.5L40 7Z" fill="#F59E0B" />
    </svg>
  );
}

export function Icon3DShieldCheck({ className = "w-16 h-16" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="shieldMain" x1="16" y1="10" x2="64" y2="68" gradientUnits="userSpaceOnUse">
          <stop stopColor="#34D399" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
        <linearGradient id="shieldGloss" x1="20" y1="12" x2="46" y2="54" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" stopOpacity="0.45" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="40" cy="72" rx="20" ry="4.5" fill="#059669" fillOpacity="0.14" />
      <path
        d="M40 10L62 19V37C62 51.5 52.6 62.6 40 68C27.4 62.6 18 51.5 18 37V19L40 10Z"
        fill="url(#shieldMain)"
      />
      <path
        d="M40 13L58 20.5V37C58 49.2 50.2 58.8 40 63.6V13Z"
        fill="#047857"
        fillOpacity="0.22"
      />
      <path
        d="M40 12L20 20.2V37C20 46 24.4 53.5 31 58.8L40 12Z"
        fill="url(#shieldGloss)"
      />
      <path
        d="M31 39.5L37.2 45.5L50 32.5"
        stroke="white"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Icon3DClockCoin({ className = "w-16 h-16" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="coinFace" x1="16" y1="14" x2="64" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FDE68A" />
          <stop offset="1" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id="coinRim" x1="16" y1="40" x2="64" y2="68" gradientUnits="userSpaceOnUse">
          <stop stopColor="#D97706" />
          <stop offset="1" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <ellipse cx="40" cy="71" rx="22" ry="4.5" fill="#D97706" fillOpacity="0.14" />
      <circle cx="40" cy="42" r="24" fill="url(#coinRim)" />
      <circle cx="40" cy="38" r="24" fill="url(#coinFace)" />
      <circle cx="40" cy="38" r="18" fill="white" fillOpacity="0.88" />
      <path d="M40 27V38.5L47.5 43" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="40" cy="38" r="2.5" fill="#B45309" />
    </svg>
  );
}

export function Icon3DCalendarCheck({ className = "w-16 h-16" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="calHeader" x1="14" y1="16" x2="66" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38BDF8" />
          <stop offset="1" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id="calBody" x1="14" y1="28" x2="66" y2="66" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#EFF6FF" />
        </linearGradient>
      </defs>
      <ellipse cx="40" cy="71" rx="24" ry="4.5" fill="#2563EB" fillOpacity="0.12" />
      <rect x="14" y="18" width="52" height="46" rx="10" fill="url(#calBody)" stroke="#BFDBFE" strokeWidth="1.5" />
      <path d="M14 28C14 22.4772 18.4772 18 24 18H56C61.5228 18 66 22.4772 66 28V31H14V28Z" fill="url(#calHeader)" />
      <rect x="25" y="12" width="5" height="11" rx="2.5" fill="#1D4ED8" />
      <rect x="50" y="12" width="5" height="11" rx="2.5" fill="#1D4ED8" />
      <path d="M31 47.5L37.5 53.5L50 40.5" stroke="#2563EB" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
