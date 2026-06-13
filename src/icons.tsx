/**
 * Professional SVG Icons for ViewTube
 * All icons share the same style: stroke-based, 1.5-2px stroke
 */
import { cn } from "./utils/cn";

const baseClass = (className?: string) => cn("fill-none stroke-current stroke-[1.8] stroke-linecap-round stroke-linejoin-round", className ?? "h-5 w-5");

/* ────────────── Navigation ────────────── */
export const HomeIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M3 11.5 12 4l9 7.5" /><path d="M5 10.5V20h14v-9.5" /></svg>
);
export const ShortsIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M8 5 17 12 8 19z" /><path d="M5 4h4M5 20h4M15 4h4M15 20h4" /></svg>
);
export const SubscriptionsIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><rect x="4" y="5" width="16" height="14" rx="1" /><path d="M8 9h8" /><path d="M8 13h5" /></svg>
);
export const LibraryIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M4 7h10l6 4v8H4z" /></svg>
);
export const DashboardIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><rect x="3" y="3" width="7" height="9" /><rect x="14" y="3" width="7" height="5" /><rect x="14" y="12" width="7" height="9" /><rect x="3" y="16" width="7" height="5" /></svg>
);

/* ────────────── Controls ────────────── */
export const PlayIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={cn("fill-current stroke-none", className ?? "h-5 w-5")}><path d="M8 5v14l11-7z" /></svg>
);
export const PauseIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={cn("fill-current stroke-none", className ?? "h-5 w-5")}><rect x="6" y="5" width="4" height="14" /><rect x="14" y="5" width="4" height="14" /></svg>
);
export const SearchIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><circle cx="11" cy="11" r="6" /><path d="m16 16 4 4" /></svg>
);
export const BellIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M15 17H9a3 3 0 0 1-3-3V10a6 6 0 1 1 12 0v4a3 3 0 0 1-3 3Z" /><path d="M10 18a2 2 0 0 0 4 0" /></svg>
);
export const KeyIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><circle cx="8" cy="15" r="4" /><path d="m15 9-2 2" /><path d="M11.5 11.5 20 3" /><path d="m17 7 2 2" /></svg>
);
export const SunIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></svg>
);
export const MoonIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
);
export const CCIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><rect x="3" y="6" width="18" height="12" rx="1" /><path d="M9 10a2 2 0 0 0-2 2v0a2 2 0 0 0 2 2M17 10a2 2 0 0 0-2 2v0a2 2 0 0 0 2 2" /></svg>
);

/* ────────────── Actions ────────────── */
export const HeartIcon = ({ className, filled }: { className?: string; filled?: boolean }) => (
  <svg viewBox="0 0 24 24" className={cn(filled ? "fill-current stroke-none" : baseClass(), className ?? "h-4 w-4")}>
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
  </svg>
);
export const ClockIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>
);
export const TrashIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M5 6l1 14h12l1-14" /></svg>
);
export const ThumbsUpIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" /></svg>
);
export const ShareIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><path d="M16 6l-4-4-4 4" /><path d="M12 2v13" /></svg>
);
export const LoopIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M21 12a9 9 0 0 1-9 9 9 9 0 0 1-6.36-2.64L3 21l2.64-2.64A9 9 0 1 1 21 12z" /></svg>
);
export const FullscreenIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M8 3H5a2 2 0 0 0-2 2v3" /><path d="M21 8V5a2 2 0 0 0-2-2h-3" /><path d="M3 16v3a2 2 0 0 0 2 2h3" /><path d="M16 21h3a2 2 0 0 0 2-2v-3" /></svg>
);
export const RewindIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M1 4v6h6" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" /><text x="12" y="15" textAnchor="middle" fontSize="7" fontWeight="bold" fill="currentColor" stroke="none">5</text></svg>
);
export const ForwardIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M23 4v6h-6" /><path d="M20.49 15a9 9 0 1 1-2.13-9.36L23 10" /><text x="12" y="15" textAnchor="middle" fontSize="7" fontWeight="bold" fill="currentColor" stroke="none">5</text></svg>
);

/* ────────────── Dashboard ────────────── */
export const BookOpenIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></svg>
);
export const MonitorIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8" /><path d="M12 17v4" /></svg>
);
export const BookmarkIcon = ({ className, filled }: { className?: string; filled?: boolean }) => (
  <svg viewBox="0 0 24 24" className={cn(filled ? "fill-current stroke-none" : baseClass(), className ?? "h-5 w-5")}>
    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
  </svg>
);
export const HistoryIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>
);
export const BookmarkCheckIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /><path d="m9 10 2 2 4-4" /></svg>
);
export const WatchLaterIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" /></svg>
);

export const ExternalLinkIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></svg>
);
export const MessageIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
);
export const SendIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M22 2L11 13" /><path d="M22 2L15 22L11 13L2 9L22 2Z" /></svg>
);
export const DownloadIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
);
export const CloseIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M18 6L6 18" /><path d="M6 6l12 12" /></svg>
);
export const ChevronDownIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M6 9l6 6 6-6" /></svg>
);
export const VolumeIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /></svg>
);
export const VolumeMuteIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" /></svg>
);

/* ────────────── Caption / Utility ────────────── */
export const TranslateIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M4 5h11M9 3v2M5 3v2"/><path d="M6 9a5 5 0 0 0 5 5M11 14a5 5 0 0 0 5-5"/><path d="M15 17l3 4 3-4"/><path d="M18 21V11"/></svg>
);
export const SettingsIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
);
export const FileTextIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
);
export const SearchTextIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
);
export const ListIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={baseClass(className)}><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
);
