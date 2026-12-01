import React from 'react';

export interface TechItem {
  id: string;
  name: string;
  role: string;
  badgeColor: string;
  icon: React.ReactNode;
}

export const TechLogos = {
  react: (
    <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
      <circle cx="16" cy="16" r="2.8" fill="#38BDF8" />
      <ellipse cx="16" cy="16" rx="13" ry="5" stroke="#38BDF8" strokeWidth="1.7" />
      <ellipse cx="16" cy="16" rx="13" ry="5" stroke="#38BDF8" strokeWidth="1.7" transform="rotate(60 16 16)" />
      <ellipse cx="16" cy="16" rx="13" ry="5" stroke="#38BDF8" strokeWidth="1.7" transform="rotate(120 16 16)" />
    </svg>
  ),
  expo: (
    <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
      <path d="M16 5L5 25.5c-.4.7.1 1.5.9 1.5h3.2c.5 0 .9-.3 1.1-.7L16 15.2l5.8 11.1c.2.4.6.7 1.1.7h3.2c.8 0 1.3-.8.9-1.5L16 5z" fill="#F8FAFC" />
    </svg>
  ),
  typescript: (
    <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
      <rect x="3" y="3" width="26" height="26" rx="5" fill="#3178C6" />
      <path d="M9.5 14.5h8.2v2.1h-2.9V25h-2.4v-8.4H9.5v-2.1zm10.2 8.2c.7.4 1.6.7 2.6.7 1 0 1.6-.4 1.6-1 0-.6-.5-.9-1.8-1.3-1.8-.6-2.8-1.5-2.8-3 0-1.7 1.4-2.9 3.6-2.9 1.1 0 2 .2 2.6.5l-.6 1.9c-.4-.2-1.1-.4-2-.4-.9 0-1.4.4-1.4.9 0 .6.6.8 1.9 1.3 1.9.7 2.7 1.6 2.7 3.1 0 1.7-1.3 3-3.9 3-1.2 0-2.3-.3-2.9-.7l.4-2.1z" fill="#FFFFFF" />
    </svg>
  ),
  tailwind: (
    <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
      <path d="M16 8.5c-3.5 0-5.7 1.7-6.5 5.2 1.3-1.7 2.8-2.4 4.6-1.9 1 .3 1.7 1 2.5 1.8 1.3 1.3 2.8 2.8 6 2.8 3.5 0 5.7-1.7 6.5-5.2-1.3 1.7-2.8 2.4-4.6 1.9-1-.3-1.7-1-2.5-1.8-1.3-1.3-2.8-2.8-6-2.8zm-6.5 7.8c-3.5 0-5.7 1.7-6.5 5.2 1.3-1.7 2.8-2.4 4.6-1.9 1 .3 1.7 1 2.5 1.8 1.3 1.3 2.8 2.8 6 2.8 3.5 0 5.7-1.7 6.5-5.2-1.3 1.7-2.8 2.4-4.6 1.9-1-.3-1.7-1-2.5-1.8-1.3-1.3-2.8-2.8-6-2.8z" fill="#38BDF8" />
    </svg>
  ),
  vite: (
    <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
      <path d="M27.5 6.8L16.6 26.5c-.3.5-1 .5-1.3 0L4.5 6.8c-.3-.6.2-1.2.8-1.1l10.6 1.9c.2 0 .3 0 .5 0l10.3-1.9c.7-.1 1.1.5.8 1.1z" fill="#646CFF" />
      <path d="M20.8 4.2l-6.4 1.3c-.2 0-.3.2-.3.4l-.4 6.7c0 .3.3.5.5.4l1.8-.4c.3-.1.6.2.5.5l-.5 2.7c-.1.3.2.6.5.5l1.1-.3c.3-.1.6.2.5.5l-.9 4.2c-.1.3.3.5.5.2l5.7-8.9c.2-.3-.1-.7-.4-.6l-1.9.4c-.3.1-.6-.2-.5-.5l1.2-6.6c.1-.3-.2-.6-.5-.5z" fill="#FACC15" />
    </svg>
  ),
  nestjs: (
    <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
      <path d="M16 4C9.5 4 5 8.8 5 15.2c0 4.5 2.4 8.5 6.3 10.6 1.7.9 3.9 1.7 5.8 2.2-.8-1.5-1.1-3-.5-4.3.9-1.8 3.2-2.2 4.6-3.7 1.8-1.8 1.9-4.8.4-6.8-.9-1.2-2.4-1.8-3.8-1.6 1.6-.9 3.6-.6 4.9.6 1.9 1.7 2.4 4.6 1.3 7.1 2-1.8 3-4.3 3-7C27 8.4 22.4 4 16 4z" fill="#E0234E" />
    </svg>
  ),
  prisma: (
    <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
      <path d="M15.8 4.2L5.5 21.5c-.4.7 0 1.6.8 1.8l9.3 2.8c.5.2 1.1 0 1.4-.4l8.8-10.2c.5-.6.4-1.5-.2-2L17.4 4.1c-.5-.5-1.3-.5-1.6.1z" stroke="#38BDF8" strokeWidth="2" fill="rgba(56,189,248,0.18)" />
      <path d="M16.2 4.5l-.4 21.6" stroke="#38BDF8" strokeWidth="1.8" />
    </svg>
  ),
  postgres: (
    <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
      <ellipse cx="16" cy="9" rx="9" ry="4" fill="#336791" stroke="#93C5FD" strokeWidth="1.5" />
      <path d="M7 9v14c0 2.2 4 4 9 4s9-1.8 9-4V9" stroke="#93C5FD" strokeWidth="1.5" fill="rgba(51,103,145,0.45)" />
      <path d="M7 16c0 2.2 4 4 9 4s9-1.8 9-4" stroke="#93C5FD" strokeWidth="1.5" />
    </svg>
  ),
  redis: (
    <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
      <path d="M16 5l11 4.5L16 14 5 9.5 16 5z" fill="#EF4444" />
      <path d="M5 14.5L16 19l11-4.5" stroke="#F87171" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 20l11 4.5L27 20" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  socketio: (
    <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
      <circle cx="16" cy="16" r="12" stroke="#F8FAFC" strokeWidth="2" />
      <path d="M17.5 8.5L11 17h4.8l-1.3 6.5L21 15h-4.8l1.3-6.5z" fill="#F8FAFC" />
    </svg>
  ),
  goong: (
    <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
      <path d="M16 4c-5 0-9 3.9-9 8.8 0 6.2 7.6 13.7 8.4 14.5.3.3.9.3 1.2 0 .8-.8 8.4-8.3 8.4-14.5C25 7.9 21 4 16 4z" fill="#10B981" />
      <circle cx="16" cy="12.5" r="3.4" fill="#FFFFFF" />
    </svg>
  ),
  webrtc: (
    <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
      <circle cx="16" cy="10" r="3.5" fill="#38BDF8" />
      <circle cx="9.5" cy="21" r="3.5" fill="#34D399" />
      <circle cx="22.5" cy="21" r="3.5" fill="#818CF8" />
      <path d="M14 13l-3 5.2M18 13l3 5.2M13 21h6" stroke="#E2E8F0" strokeWidth="1.6" />
    </svg>
  ),
  docker: (
    <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
      <rect x="6" y="13" width="4" height="3.5" rx="0.6" fill="#38BDF8" />
      <rect x="11" y="13" width="4" height="3.5" rx="0.6" fill="#38BDF8" />
      <rect x="16" y="13" width="4" height="3.5" rx="0.6" fill="#38BDF8" />
      <rect x="11" y="8.5" width="4" height="3.5" rx="0.6" fill="#38BDF8" />
      <rect x="16" y="8.5" width="4" height="3.5" rx="0.6" fill="#38BDF8" />
      <path d="M4 18.5h22.5c-.6 4.8-4.5 7.5-10.5 7.5-6.6 0-11.2-3-12-7.5z" fill="#0EA5E9" />
    </svg>
  ),
  zustand: (
    <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
      <circle cx="10" cy="10" r="3" fill="#F59E0B" />
      <circle cx="22" cy="10" r="3" fill="#F59E0B" />
      <circle cx="16" cy="17.5" r="7.5" fill="#FBBF24" />
      <circle cx="13.5" cy="16" r="1.1" fill="#0F172A" />
      <circle cx="18.5" cy="16" r="1.1" fill="#0F172A" />
      <ellipse cx="16" cy="19" rx="2.2" ry="1.5" fill="#78350F" />
    </svg>
  ),
  supabase: (
    <svg viewBox="0 0 32 32" className="w-7 h-7" fill="none">
      <path d="M17.8 27.2c-.7.9-2.2.4-2.2-.8V17h9.2c1.6 0 2.5 1.9 1.5 3.2l-8.5 7z" fill="#3ECF8E" />
      <path d="M14.2 4.8c.7-.9 2.2-.4 2.2.8V15H7.2c-1.6 0-2.5-1.9-1.5-3.2l8.5-7z" fill="#249361" />
    </svg>
  ),
};
