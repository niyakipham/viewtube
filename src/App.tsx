import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { cn } from "./utils/cn";
import { relativeTime, searchYouTube, fetchChannelContent, fetchVideoFormats, getThumbnailFallbacks, type YTVideo, type VideoFormat, type SearchFilters } from "./youtube";
import { YouTubePlayer, type YTPlayerHandle } from "./YouTubePlayer";
import { fetchCaptionTracks, downloadCaptions, downloadYouTubeTranslatedCaptions, translateCues, findCueAt, fetchBilingualCaptions, exportCuesAsSRT, exportCuesAsVTT, downloadCaptionFile, searchInCues, type CaptionCue, type BilingualCue, type CaptionTrackInfo } from "./captions";
import {
  BellIcon,
  DashboardIcon,
  HeartIcon,
  HistoryIcon,
  HomeIcon,
  LibraryIcon,
  MoonIcon,
  PlayIcon,
  PauseIcon,
  SearchIcon,
  ShortsIcon,
  SunIcon,
  SubscriptionsIcon,
  TrashIcon,
  WatchLaterIcon,
  MonitorIcon,
  MessageIcon,
  CloseIcon,
  ChevronDownIcon,
  VolumeIcon,
  VolumeMuteIcon,
  RewindIcon,
  ForwardIcon,
  FullscreenIcon,
  CCIcon,
  DownloadIcon,
  ShareIcon,
  TranslateIcon,
  SettingsIcon,
  FileTextIcon,
  SearchTextIcon,
  ListIcon,
} from "./icons";

type Theme = "light" | "dark" | "system";
type PageKey = "home" | "channels" | "dashboard" | "shorts";
type DashTab = "history" | "favorites" | "watchlater";
type NavKey = "home" | "shorts" | "subscriptions" | "dashboard";
type SavedVideo = YTVideo & { savedAt: number };
type ChannelData = {
  id: string;
  channelId: string;
  name: string;
  handle: string;
  category: string;
  subscribers: string;
  videoCount: string;
  description: string;
  verified: boolean;
};

const LS = { theme: "vt_theme", history: "vt_history", favorites: "vt_favorites", watchLater: "vt_watch_later", userTopics: "vt_user_topics", onboardingDone: "vt_onboarding_done" };
const MAX_HISTORY = 200;

const NAV_ITEMS: Array<{ key: NavKey; label: string; icon: NavKey }> = [
  { key: "home", label: "Trang chủ", icon: "home" },
  { key: "shorts", label: "Shorts", icon: "shorts" },
  { key: "dashboard", label: "Dashboard", icon: "dashboard" },
];

const SUGGESTED_TOPICS = [
  "Anime", "One Piece", "Naruto", "Gaming", "Âm nhạc", "Phim", "Tech", "Vlog", "Nấu ăn", "Podcast",
  "Thể thao", "Khoa học", "Lịch sử", "Giáo dục", "Tin tức", "Giải trí", "Thiết kế", "Lập trình", "Du lịch", "Fashion",
];

function buildChipQ(topics: string[]): { chips: string[]; chipQ: Record<string, string> } {
  const defaultQ = topics[0] ? topics[0].toLowerCase() : "anime vietsub moi nhat 2026";
  const chips = ["Trang chủ", ...topics];
  const chipQ: Record<string, string> = { "Trang chủ": defaultQ };
  for (const t of topics) {
    chipQ[t] = t.toLowerCase();
  }
  return { chips, chipQ };
}

const CHANNELS: ChannelData[] = [
  { id: "c1", channelId: "UCpjlh4ywBFT1k7EB6BHxTMA", name: "Sơn Tùng M-TP Official", handle: "@SonTungMTP", category: "Âm nhạc", subscribers: "11.8M", videoCount: "215", description: "Official channel for Sơn Tùng M-TP.", verified: true },
  { id: "c2", channelId: "UCV4JqQDX1GCqmVCq7gXFkzQ", name: "Rap Việt Official", handle: "@RapVietOfficial", category: "Giải trí", subscribers: "3.1M", videoCount: "890", description: "Sân chơi Hip-hop hàng đầu Việt Nam.", verified: true },
  { id: "c3", channelId: "UC_x5XG1OV2P6uZZ5FSM9Ttw", name: "VOH Online", handle: "@VOH", category: "Tin tức", subscribers: "1.4M", videoCount: "12K", description: "Đài phát thanh nhân dân TP.HCM.", verified: true },
  { id: "c4", channelId: "UCJXGnI2K0hYTFT-RpMhBJPw", name: "Serien", handle: "@serien", category: "Gaming", subscribers: "2.8M", videoCount: "680", description: "Review game chất lượng cao.", verified: true },
  { id: "c5", channelId: "UCbmNph6atAoGfqLoCL_duAg", name: "Thiết Kế Đồ Hoạ", handle: "@designvn", category: "Thiết kế", subscribers: "450K", videoCount: "310", description: "Học thiết kế chuyên nghiệp.", verified: false },
  { id: "c6", channelId: "UCWX3yGbODI3HLpM7BxZdlOw", name: "Bestie", handle: "@bestievn", category: "Lifestyle", subscribers: "5.6M", videoCount: "3.2K", description: "Cẩm nang phái đẹp.", verified: true },
];

function rLS<T>(k: string, d: T): T { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : d; } catch { return d; } }
function wLS<T>(k: string, v: T) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);
  return reduced;
}

export default function App() {
  const reduced = useReducedMotion();
  const [theme, setTheme] = useState<Theme>(() => rLS(LS.theme, "light"));
  const [page, setPage] = useState<PageKey>("home");
  const [dashTab, setDashTab] = useState<DashTab>("history");
  const [searchInput, setSearchInput] = useState("");
  const [userTopics, setUserTopics] = useState<string[]>(() => rLS(LS.userTopics, []));
  const [onboardingDone, setOnboardingDone] = useState<boolean>(() => rLS(LS.onboardingDone, false));
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [activeQuery, setActiveQuery] = useState(() => {
    const topics: string[] = rLS(LS.userTopics, []);
    return topics[0] ? topics[0].toLowerCase() : "anime vietsub moi nhat 2026";
  });
  const [activeChip, setActiveChip] = useState("Trang chủ");
  const [showFilters, setShowFilters] = useState(false);
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [filters, setFilters] = useState<SearchFilters>({ order: "relevance", videoDuration: "any" });
  const [recentSearches, setRecentSearches] = useState<string[]>(() => rLS("vt_recent_searches", []));
  const [showRecentSearch, setShowRecentSearch] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [videos, setVideos] = useState<YTVideo[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextPage, setNextPage] = useState<string | null>(null);

  const [watchVideo, setWatchVideo] = useState<YTVideo | null>(null);
  const [watchChannel, setWatchChannel] = useState<ChannelData | null>(null);

  const [shorts, setShorts] = useState<YTVideo[]>([]);

  const [history, setHistory] = useState<SavedVideo[]>([]);
  const [favorites, setFavorites] = useState<SavedVideo[]>([]);
  const [watchLater, setWatchLater] = useState<SavedVideo[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

  const resolvedTheme = useMemo(() => {
    if (theme !== "system") return theme;
    if (typeof window === "undefined") return "light";
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }, [theme]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
    wLS(LS.theme, theme);
  }, [theme, resolvedTheme]);

  useEffect(() => {
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      document.documentElement.classList.toggle("dark", mq.matches);
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [theme]);
  useEffect(() => {
    setHistory(rLS(LS.history, []));
    setFavorites(rLS(LS.favorites, []));
    setWatchLater(rLS(LS.watchLater, []));
    setHydrated(true);
  }, []);
  useEffect(() => { if (hydrated) wLS(LS.history, history); }, [history, hydrated]);
  useEffect(() => { if (hydrated) wLS(LS.favorites, favorites); }, [favorites, hydrated]);
  useEffect(() => { if (hydrated) wLS(LS.watchLater, watchLater); }, [watchLater, hydrated]);
  useEffect(() => wLS(LS.userTopics, userTopics), [userTopics]);
  useEffect(() => wLS(LS.onboardingDone, onboardingDone), [onboardingDone]);
  useEffect(() => wLS("vt_recent_searches", recentSearches), [recentSearches]);

  useEffect(() => {
    if (!onboardingDone && userTopics.length === 0) {
      const t = setTimeout(() => setShowOnboarding(true), 600);
      return () => clearTimeout(t);
    }
  }, [onboardingDone, userTopics.length]);

  const historyIds = useMemo(() => new Set(history.map(v => v.id)), [history]);
  const favoriteIds = useMemo(() => new Set(favorites.map(v => v.id)), [favorites]);
  const watchLaterIds = useMemo(() => new Set(watchLater.map(v => v.id)), [watchLater]);

  const { chips, chipQ } = useMemo(() => buildChipQ(userTopics), [userTopics]);

  const fetchVids = useCallback(async (q: string, f?: SearchFilters, append = false) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError(null);
    try {
      const pageToken = append ? (nextPage ?? undefined) : undefined;
      const r = await searchYouTube(q, undefined, pageToken, 10, f);
      setVideos(prev => append ? [...prev, ...r.items.filter(v => !prev.some(p => p.id === v.id))] : r.items);
      setNextPage(r.nextPageToken);
    } catch (e: any) {
      setError(e.message || "Lỗi tải video từ proxy.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [nextPage]);

  const observerRef = useRef<IntersectionObserver | null>(null);
  useEffect(() => {
    if (observerRef.current) observerRef.current.disconnect();
    const node = loadMoreSentinelRef.current;
    if (!node || !nextPage || loadingMore || loading) return;

    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && nextPage && !loadingMore && !loading) {
          fetchVids(activeQuery, filters, true);
        }
      },
      { rootMargin: "400px" }
    );
    observerRef.current.observe(node);
    return () => observerRef.current?.disconnect();
  }, [nextPage, loadingMore, loading, activeQuery, filters, fetchVids]);

  useEffect(() => { if (page === "home") { setNextPage(null); fetchVids(activeQuery, filters); } }, [activeQuery, page, filters]);
  useEffect(() => { if (!isSearchMode) setShowFilters(false); }, [isSearchMode]);

  const fetchShorts = useCallback(async (topic?: string) => {
    setLoading(true); setError(null);
    try {
      const q = topic ? `shorts ${topic}` : "shorts anime vietsub hot";
      const r = await searchYouTube(q, undefined, undefined, 24, { videoDuration: "short" });
      setShorts(r.items);
    } catch (e: any) {
      setError(e.message || "Lỗi tải shorts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (page === "shorts") fetchShorts(activeQuery); }, [page, fetchShorts, activeQuery]);

  const handleSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = searchInput.trim();
    if (!q) return;
    setRecentSearches(prev => [q, ...prev.filter(s => s !== q)].slice(0, 10));
    setActiveChip("");
    setActiveQuery(q);
    setIsSearchMode(true);
    setPage("home");
    setShowRecentSearch(false);
  };
  const goChip = (chip: string) => { setActiveChip(chip); setActiveQuery(chipQ[chip] || chip.toLowerCase()); setSearchInput(""); setIsSearchMode(false); setPage("home"); };

  const openVideo = useCallback((v: YTVideo) => {
    setWatchVideo(v);
    document.body.style.overflow = "hidden";
    setHistory(prev => [{ ...v, savedAt: Date.now() }, ...prev.filter(x => x.id !== v.id)].slice(0, MAX_HISTORY));
  }, []);
  const closeVideo = useCallback(() => { setWatchVideo(null); document.body.style.overflow = ""; }, []);
  const openChannelModal = useCallback((ch: ChannelData) => { setWatchChannel(ch); document.body.style.overflow = "hidden"; }, []);
  const closeChannelModal = useCallback(() => { setWatchChannel(null); document.body.style.overflow = ""; }, []);

  const openChannelByInfo = useCallback((channelId: string, name?: string) => {
    const found = CHANNELS.find(c => c.channelId === channelId);
    if (found) { openChannelModal(found); return; }
    const minimal: ChannelData = { id: channelId, channelId, name: name || "Channel", handle: "", category: "", subscribers: "...", videoCount: "", description: "Đang tải dữ liệu kênh...", verified: false };
    setWatchChannel(minimal);
    document.body.style.overflow = "hidden";
  }, [openChannelModal]);

  const toggleFavorite = useCallback((v: YTVideo) => setFavorites(prev => prev.some(x => x.id === v.id) ? prev.filter(x => x.id !== v.id) : [{ ...v, savedAt: Date.now() }, ...prev]), []);
  const toggleWatchLater = useCallback((v: YTVideo) => setWatchLater(prev => prev.some(x => x.id === v.id) ? prev.filter(x => x.id !== v.id) : [{ ...v, savedAt: Date.now() }, ...prev]), []);

  const handleTopicsSubmit = (topics: string[]) => {
    setUserTopics(topics);
    setOnboardingDone(true);
    setShowOnboarding(false);
    if (topics.length > 0) {
      setActiveQuery(topics[0].toLowerCase());
      setActiveChip("Trang chủ");
    }
  };

  return (
    <MotionConfig reducedMotion={reduced ? "always" : "never"}>
    <div className={cn("relative min-h-screen vt-bg vt-text font-sans", theme === "dark" ? "dark" : "")}>

       {/* Header */}
       <header className="sticky top-0 z-40 border-b-2 vt-border vt-bg/90 backdrop-blur-2xl px-4 lg:px-6 safe-area-top" role="banner">
         <div className="flex h-14 sm:h-16 items-center gap-2 sm:gap-3">
           <button onClick={() => goChip("Trang chủ")} className="flex shrink-0 items-center gap-2 group" aria-label="Về trang chủ">
             <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl transition-all duration-200 shadow-[2px_2px_0px_var(--border)] group-hover:shadow-[3px_3px_0px_var(--border)] group-hover:-translate-y-0.5" style={{background: 'var(--gradient-1)', color: 'var(--on-accent)', border: '2px solid var(--border)'}}><PlayIcon className="h-4 w-4 sm:h-5 sm:w-5" /></div>
             <div className="hidden sm:block text-left">
               <p className="font-black text-[1rem] tracking-tight font-mono uppercase leading-none"><span className="vt-gradient-text">View</span>TUBE</p>
               <p className="text-[0.5rem] font-bold vt-text-muted tracking-widest uppercase font-mono">Xem Video Trực Tuyến</p>
             </div>
           </button>

           <form onSubmit={handleSearch} className="mx-2 sm:mx-4 flex-1 max-w-lg hidden lg:block relative" role="search" aria-label="Tìm kiếm video">
             <div className="flex items-center border-2 vt-border vt-bg-elevated rounded-xl focus-within:shadow-[4px_4px_0px_var(--border)] transition-all duration-200">
               <SearchIcon className="ml-3 h-4 w-4 vt-text-muted shrink-0" />
               <input
                 ref={searchInputRef}
                 value={searchInput}
                 onChange={e => setSearchInput(e.target.value)}
                 onFocus={() => recentSearches.length > 0 && !searchInput && setShowRecentSearch(true)}
                 onBlur={() => setTimeout(() => setShowRecentSearch(false), 200)}
                 className="w-full bg-transparent px-2.5 py-2 text-sm vt-text outline-none font-mono"
                 placeholder="Tìm kiếm..."
                 aria-label="Tìm kiếm video"
               />
               {searchInput && (
                 <motion.button
                   type="button"
                   onClick={() => setSearchInput("")}
                   initial={{ opacity: 0, scale: 0 }}
                   animate={{ opacity: 1, scale: 1 }}
                   className="mr-1 vt-text-muted hover:vt-text transition-colors"
                 >
                   <CloseIcon className="h-4 w-4" />
                 </motion.button>
               )}
               <button type="submit" className="m-1 rounded-lg px-5 py-1.5 text-[0.65rem] font-black font-mono uppercase tracking-widest transition-all duration-200 shadow-[2px_2px_0px_var(--border)] hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)]" style={{background: 'var(--gradient-1)', color: 'var(--on-accent)', border: '2px solid var(--border)'}} aria-label="Tìm kiếm">Tìm</button>
             </div>
             <AnimatePresence>
               {showRecentSearch && recentSearches.length > 0 && (
                 <motion.div
                   initial={{ opacity: 0, y: -8, scale: 0.98 }}
                   animate={{ opacity: 1, y: 0, scale: 1 }}
                   exit={{ opacity: 0, y: -8, scale: 0.98 }}
                   transition={{ duration: 0.15 }}
                   className="absolute top-full left-0 right-0 mt-1.5 vt-bg-elevated border-2 vt-border rounded-xl shadow-[4px_4px_0px_var(--border)] overflow-hidden z-50"
                 >
                   <div className="p-2">
                     <p className="vt-kicker px-2 py-1">Tìm kiếm gần đây</p>
                     {recentSearches.map((s, i) => (
                       <motion.button
                         key={i}
                         initial={{ opacity: 0, x: -8 }}
                         animate={{ opacity: 1, x: 0 }}
                         transition={{ delay: i * 0.03 }}
                         type="button"
                         onMouseDown={(e) => { e.preventDefault(); setSearchInput(s); handleSearch(); }}
                         className="flex w-full items-center gap-2 px-2 py-2 rounded-lg hover:vt-bg-soft transition-colors text-left"
                       >
                         <HistoryIcon className="h-3.5 w-3.5 vt-text-muted shrink-0" />
                         <span className="text-[0.75rem] font-mono vt-text flex-1 truncate">{s}</span>
                         <button
                           type="button"
                           onMouseDown={(e) => { e.stopPropagation(); setRecentSearches(prev => prev.filter((_, j) => j !== i)); }}
                           className="vt-text-muted hover:vt-text transition-colors shrink-0"
                         >
                           <CloseIcon className="h-3 w-3" />
                         </button>
                       </motion.button>
                     ))}
                     <button
                       type="button"
                       onMouseDown={() => setRecentSearches([])}
                       className="w-full text-center py-1.5 text-[0.6rem] font-mono font-bold vt-text-muted hover:vt-text transition-colors"
                     >
                       Xoá tất cả
                     </button>
                   </div>
                 </motion.div>
               )}
             </AnimatePresence>
           </form>

           {/* Mobile search toggle */}
           <motion.button
             whileTap={{ scale: 0.9 }}
             onClick={() => { setPage("home"); setTimeout(() => document.getElementById("mobile-search")?.focus(), 100); }}
             className="lg:hidden flex h-9 w-9 items-center justify-center border-2 vt-border vt-bg-elevated vt-text rounded-xl shadow-[2px_2px_0px_var(--border)] hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] transition-all duration-200 active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)]"
             aria-label="Mở tìm kiếm"
           >
             <SearchIcon className="h-4 w-4" />
           </motion.button>

           <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
             <motion.button
               whileTap={{ scale: 0.9 }}
               onClick={() => setTheme(theme === "dark" ? "system" : theme === "system" ? "light" : "dark")}
               className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center border-2 vt-border vt-bg-elevated vt-text rounded-xl shadow-[2px_2px_0px_var(--border)] hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] transition-all duration-200 active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)]"
               aria-label={theme === "dark" ? "Chuyển sang chế độ hệ thống" : theme === "system" ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
             >
               {theme === "dark" ? <MoonIcon className="h-4 w-4" /> : theme === "system" ? <MonitorIcon className="h-4 w-4" /> : <SunIcon className="h-4 w-4" />}
             </motion.button>
             <button onClick={() => setPage("dashboard")} className={cn("hidden h-10 items-center gap-1.5 border-2 vt-border rounded-xl px-3 sm:px-4 text-[0.65rem] font-black font-mono uppercase tracking-widest md:inline-flex transition-all duration-200 shadow-[2px_2px_0px_var(--border)]", page === "dashboard" ? "" : "vt-bg-elevated vt-text hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)]")} aria-label="Mở Dashboard" style={page === "dashboard" ? {background: 'var(--gradient-1)', color: 'var(--on-accent)', border: '2px solid var(--border)'} : {}}>Dashboard</button>
             <motion.button
               whileTap={{ scale: 0.9 }}
               className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center border-2 vt-border vt-bg-elevated vt-text rounded-xl shadow-[2px_2px_0px_var(--border)] hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] transition-all duration-200 active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)] relative"
               aria-label="Thông báo"
             >
               <BellIcon className="h-4 w-4" />
               <span className="absolute -top-1 -right-1 flex h-3 w-3">
                 <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                 <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500 border-2 vt-bg" />
               </span>
             </motion.button>
           </div>
         </div>

         {/* Mobile search bar */}
         <AnimatePresence>
           {page === "home" && (
             <motion.form
               onSubmit={handleSearch}
               initial={{ height: 0, opacity: 0 }}
               animate={{ height: "auto", opacity: 1 }}
               exit={{ height: 0, opacity: 0 }}
               transition={{ duration: 0.2 }}
               className="lg:hidden overflow-hidden"
             >
               <div className="pb-3 pt-0.5">
                 <div className="flex items-center border-2 vt-border vt-bg-elevated rounded-xl focus-within:shadow-[4px_4px_0px_var(--border)] transition-all duration-200">
                   <SearchIcon className="ml-3 h-4 w-4 vt-text-muted shrink-0" />
                   <input id="mobile-search" value={searchInput} onChange={e => setSearchInput(e.target.value)} className="w-full bg-transparent px-2.5 py-2 text-sm vt-text outline-none font-mono" placeholder="Tìm kiếm video..." />
                   {searchInput && (
                     <motion.button
                       type="button"
                       onClick={() => setSearchInput("")}
                       initial={{ opacity: 0 }}
                       animate={{ opacity: 1 }}
                       className="mr-2 vt-text-muted hover:vt-text"
                     >
                       <CloseIcon className="h-4 w-4" />
                     </motion.button>
                   )}
                   <button type="submit" className="m-1 rounded-lg px-4 py-1.5 text-[0.65rem] font-black font-mono uppercase tracking-widest transition-all duration-200 shadow-[2px_2px_0px_var(--border)] hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)]" style={{background: 'var(--gradient-1)', color: 'var(--on-accent)', border: '2px solid var(--border)'}}>Tìm</button>
                 </div>
               </div>
             </motion.form>
           )}
         </AnimatePresence>
       </header>

      <div className="flex w-full">
        {/* Sidebar */}
        <aside className="hidden w-[220px] shrink-0 border-r-2 vt-border vt-bg-soft/50 xl:block" role="complementary" aria-label="Thanh bên">
          <div className="sticky top-[64px] flex h-[calc(100vh-64px)] flex-col px-3 py-4 overflow-y-auto">
            <nav className="space-y-1" role="navigation" aria-label="Điều hướng chính">
              {NAV_ITEMS.map(item => {
                const active = (item.key === "home" && page === "home") || (item.key === "shorts" && page === "shorts") || (item.key === "dashboard" && page === "dashboard");
                const onClick = item.key === "dashboard" ? () => setPage("dashboard") : item.key === "shorts" ? () => setPage("shorts") : () => goChip("Trang chủ");
                return <NavButton key={item.key} item={item} active={active} onClick={onClick} />;
              })}
            </nav>
            <div className="my-4 mx-1 h-px bg-[var(--border)] opacity-50" role="separator" />
            <div className="space-y-1">
              <p className="px-2.5 pb-2 vt-kicker">Cá nhân</p>
              {[
                { icon: <HistoryIcon className="h-4 w-4" />, label: "Lịch sử", count: history.length, k: "history" },
                { icon: <HeartIcon className="h-4 w-4" filled />, label: "Yêu thích", count: favorites.length, k: "favorites" },
                { icon: <WatchLaterIcon className="h-4 w-4" />, label: "Xem sau", count: watchLater.length, k: "watchlater" },
              ].map(({ icon, label, count, k }) => (
                <button key={label} onClick={() => { setPage("dashboard"); setDashTab(k as DashTab); }} className="group flex w-full items-center gap-3 px-3 py-2.5 border-2 border-transparent rounded-xl vt-text transition-all duration-200 hover:border-[var(--border)] hover:shadow-[2px_2px_0px_var(--border)] hover:-translate-y-0.5 font-mono text-[0.75rem] font-bold uppercase tracking-wide" aria-label={`${label} (${count})`}>
                  <span className="opacity-60 group-hover:opacity-100 transition-all duration-200">{icon}</span>
                  <span className="flex-1 text-left">{label}</span>
                  <span className="vt-badge min-w-[20px] h-5 text-[0.5rem]">{count}</span>
                </button>
              ))}
            </div>
            <div className="mt-auto pt-4">
              <div className="vt-panel p-3 text-center rounded-xl !shadow-[4px_4px_0px_var(--accent)]" style={{background: 'var(--accent-soft)', borderColor: 'var(--accent)'}}>
                <div className="flex items-center justify-center gap-1.5">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{background: 'var(--accent)'}} />
                    <span className="relative inline-flex rounded-full h-2 w-2" style={{background: 'var(--accent)'}} />
                  </span>
                  <p className="text-[0.55rem] font-black uppercase tracking-widest font-mono" style={{color: 'var(--accent)'}}>Piped Proxy Active</p>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 vt-bg overflow-hidden">
          <div className="mx-auto w-full max-w-[1400px] px-4 py-6 lg:px-8">
            <AnimatePresence mode="wait">
            {page === "home" && (
              <motion.div
                key="home"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25, ease: "easeInOut" }}
                className="space-y-6">
                {/* Chips */}
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center justify-between">
                  <div className="flex-1 overflow-hidden">
                    <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden py-0.5">
                      {chips.map(chip => (
                        <motion.button
                          key={chip}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => goChip(chip)}
                          className={cn("vt-pill shrink-0 px-5 py-2 text-[0.7rem] font-black font-mono uppercase tracking-widest transition-all duration-200 shadow-[2px_2px_0px_var(--border)]", activeChip === chip ? "vt-on-accent" : "vt-bg-elevated vt-text hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)]")}
                          style={activeChip === chip ? {background: 'var(--gradient-1)', border: '2px solid var(--border)'} : {}}
                        >
                          {chip}
                        </motion.button>
                      ))}
                      {userTopics.length > 0 && (
                        <motion.button
                          whileTap={{ scale: 0.95 }}
                          onClick={() => setShowOnboarding(true)}
                          className="vt-pill shrink-0 px-5 py-2 text-[0.7rem] font-black font-mono uppercase tracking-widest transition-all duration-200 shadow-[2px_2px_0px_var(--border)] vt-bg-elevated vt-accent-text hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)]"
                          style={{border: '2px solid var(--accent)'}}
                        >
                          + Chủ đề
                        </motion.button>
                      )}
                    </div>
                  </div>
                  {isSearchMode && (
                    <motion.button
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setShowFilters(!showFilters)}
                      className={cn("vt-pill flex h-10 items-center gap-1.5 px-5 text-[0.7rem] font-black font-mono uppercase tracking-widest transition-all duration-200 shadow-[2px_2px_0px_var(--border)]", showFilters ? "vt-on-accent" : "vt-bg-elevated vt-text hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)]")}
                      style={showFilters ? {background: 'var(--gradient-1)'} : {}}
                    >
                      <SearchIcon className="h-4 w-4" /> Bộ lọc
                    </motion.button>
                  )}
                </div>

                {/* Filters */}
                <AnimatePresence>
                  {showFilters && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="vt-panel-soft grid gap-4 p-4 sm:grid-cols-2">
                        <div>
                          <p className="mb-2 vt-kicker">Sắp xếp</p>
                          <div className="flex flex-wrap gap-2">
                            {[{ k: "relevance", l: "Related" }, { k: "date", l: "Newest" }, { k: "viewCount", l: "Popular" }].map(o => (
                              <button key={o.k} onClick={() => setFilters(prev => ({ ...prev, order: o.k as any }))} className={cn("border-2 rounded-xl px-4 py-1.5 text-[0.7rem] font-black font-mono uppercase tracking-widest transition-all duration-200 shadow-[2px_2px_0px_var(--border)]", filters.order === o.k ? "vt-on-accent" : "vt-bg-elevated vt-text hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)]")} style={filters.order === o.k ? {background: 'var(--gradient-1)'} : {}}>{o.l}</button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <p className="mb-2 vt-kicker">Thời lượng</p>
                          <div className="flex flex-wrap gap-2">
                            {[{ k: "any", l: "All" }, { k: "short", l: "Short" }, { k: "medium", l: "Medium" }, { k: "long", l: "Long" }].map(d => (
                              <button key={d.k} onClick={() => setFilters(prev => ({ ...prev, videoDuration: d.k as any }))} className={cn("border-2 rounded-xl px-4 py-1.5 text-[0.7rem] font-black font-mono uppercase tracking-widest transition-all duration-200 shadow-[2px_2px_0px_var(--border)]", filters.videoDuration === d.k ? "vt-on-accent" : "vt-bg-elevated vt-text hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)]")} style={filters.videoDuration === d.k ? {background: 'var(--gradient-1)'} : {}}>{d.l}</button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 border-2 border-red-500 bg-red-50 dark:bg-red-950/20 text-red-600 font-black font-mono text-sm uppercase tracking-wider rounded-xl shadow-[4px_4px_0px_#ef4444] flex items-center gap-3"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-500 text-white text-sm font-bold">!</span>
                    {error}
                  </motion.div>
                )}
                {/* Featured Video */}
                <AnimatePresence mode="wait">
                  {!loading && videos[0] && <FeaturedVideo key={videos[0].id} video={videos[0]} onOpen={openVideo} />}
                </AnimatePresence>

                {/* Video Grid */}
                <div className="space-y-4">
                  <div className="flex items-end justify-between border-b-2 vt-border pb-3">
                    <div>
                      <p className="vt-kicker mb-1">[ KHÁM PHÁ ]</p>
                      <h2 className="text-xl font-black tracking-tight font-mono uppercase"><span className="vt-gradient-text">{activeChip || "Video gợi ý"}</span></h2>
                    </div>
                    {videos.length > 0 && (
                      <span className="text-[0.65rem] font-black vt-text-muted font-mono uppercase tracking-wider tabular-nums">{videos.length} videos</span>
                    )}
                  </div>
                  {loading ? (
                    <GridSkeleton />
                  ) : (
                    <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2 2xl:grid-cols-3">
                      {videos.map((v, i) => (
                        <VideoCard key={`${v.id}-${i}`} video={v} index={i} onPlay={openVideo} onChannel={openChannelByInfo} inHistory={historyIds.has(v.id)} inFav={favoriteIds.has(v.id)} inWL={watchLaterIds.has(v.id)} onFav={toggleFavorite} onWL={toggleWatchLater} />
                      ))}
                    </div>
                  )}
                  {loadingMore && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex justify-center pt-6 pb-2"
                    >
                      <div className="flex items-center gap-3 px-6 py-3 rounded-full border-2 vt-border vt-bg-elevated shadow-[2px_2px_0px_var(--border)]">
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--accent)]" />
                        <span className="text-[0.7rem] font-black font-mono uppercase tracking-widest vt-accent-text">Đang tải thêm...</span>
                      </div>
                    </motion.div>
                  )}
                  {nextPage && !loading && !loadingMore && <div ref={loadMoreSentinelRef} className="h-6" />}
                </div>
              </motion.div>
            )}
            {page === "channels" && (
              <motion.div key="channels" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
                <ChannelsPage channels={CHANNELS} onOpenChannel={openChannelModal} onSearch={(q: string) => { setSearchInput(q); setActiveQuery(q); setActiveChip(""); setPage("home"); }} />
              </motion.div>
            )}
            {page === "shorts" && (
              <motion.div key="shorts" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
                <ShortsPage shorts={shorts} loading={loading} error={error} onPlay={openVideo} />
              </motion.div>
            )}
            {page === "dashboard" && (
              <motion.div key="dashboard" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
                <DashboardPage tab={dashTab} setTab={setDashTab} history={history} favorites={favorites} watchLater={watchLater} onPlay={openVideo} onChannel={openChannelByInfo} onFav={toggleFavorite} onWL={toggleWatchLater} favoriteIds={favoriteIds} watchLaterIds={watchLaterIds} onClearHistory={() => setHistory([])} onGoHome={() => goChip("Trang chủ")} />
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </main>
      </div>

      <AnimatePresence mode="wait">{watchVideo && <VideoModal key={watchVideo.id} video={watchVideo} onClose={closeVideo} onChannel={openChannelByInfo} onPlayVideo={openVideo} />}</AnimatePresence>
      <AnimatePresence>{watchChannel && <ChannelModal channel={watchChannel} onClose={closeChannelModal} onOpenVideo={openVideo} />}</AnimatePresence>
      <AnimatePresence>{showOnboarding && <OnboardingModal onSubmit={handleTopicsSubmit} currentTopics={userTopics} onClose={() => { setShowOnboarding(false); if (userTopics.length > 0) setOnboardingDone(true); }} />}</AnimatePresence>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 border-t-2 vt-border vt-bg/95 backdrop-blur-xl safe-area-bottom" role="navigation" aria-label="Điều hướng chính">
        <div className="flex items-center justify-around px-2 py-1">
          {[
            { key: "home" as const, icon: <HomeIcon className="h-5 w-5" />, label: "Trang chủ", page: "home" as PageKey },
            { key: "shorts" as const, icon: <ShortsIcon className="h-5 w-5" />, label: "Shorts", page: "shorts" as PageKey },
            { key: "dashboard" as const, icon: <DashboardIcon className="h-5 w-5" />, label: "Cá nhân", page: "dashboard" as PageKey },
          ].map(item => {
            const isActive = item.key === "home" ? page === "home" : item.key === "shorts" ? page === "shorts" : page === "dashboard";
            return (
              <motion.button
                key={item.key}
                onClick={() => item.key === "home" ? goChip("Trang chủ") : setPage(item.page)}
                className={cn("flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-all min-w-[64px] vt-ripple relative", isActive ? "vt-accent-text" : "vt-text-muted")}
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                whileTap={{ scale: 0.92 }}
                transition={{ type: "spring", stiffness: 500, damping: 17 }}
              >
                <motion.div
                  animate={{ scale: isActive ? 1.15 : 1 }}
                  transition={{ type: "spring", stiffness: 400, damping: 20 }}
                >
                  {item.icon}
                </motion.div>
                <span className="text-[0.5rem] font-bold font-mono uppercase tracking-wider">{item.label}</span>
                <AnimatePresence>
                  {isActive && (
                    <motion.div
                        initial={{ width: 0, opacity: 0 }}
                      animate={{ width: 20, opacity: 1 }}
                      exit={{ width: 0, opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="h-0.5 rounded-full mt-0.5" style={{background: 'var(--gradient-1)'}}
                    />
                  )}
                </AnimatePresence>
              </motion.button>
            );
          })}
        </div>
      </nav>

      {/* Spacer for bottom nav on mobile */}
      <div className="lg:hidden h-16" />
    </div>
    </MotionConfig>
  );
}


/* ══════════════════════ COMPONENTS ══════════════════════ */
const VideoCard = React.memo(function VideoCard({ video, index, onPlay, onChannel, inHistory, inFav, inWL, onFav, onWL }: any) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const fallbackIdx = useRef(0);
  const thumbUrls = useMemo(() => {
    const urls = getThumbnailFallbacks(video.id);
    if (video.thumbnail && !urls.includes(video.thumbnail)) urls.unshift(video.thumbnail);
    return urls;
  }, [video.id, video.thumbnail]);
  const [imgSrc, setImgSrc] = useState(video.thumbnail);

  const handleImgError = () => {
    fallbackIdx.current++;
    if (fallbackIdx.current < thumbUrls.length) {
      setImgSrc(thumbUrls[fallbackIdx.current]);
    } else {
      setImgFailed(true);
      setImgLoaded(true);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.03, 0.15) }}
      className="group flex flex-col vt-video-card-wrap"
    >
      <div
        onClick={() => onPlay(video)}
        className="relative aspect-video w-full cursor-pointer overflow-hidden border-2 vt-border rounded-xl vt-card vt-card-glow"
        role="button"
        tabIndex={0}
        aria-label={`Xem video: ${video.title}`}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPlay(video); } }}
      >
        {!imgLoaded && !imgFailed && <div className="absolute inset-0 vt-shimmer z-10" />}
        {imgFailed && (
          <div className="absolute inset-0 flex items-center justify-center z-10" style={{background: 'var(--bg-soft)'}}>
            <PlayIcon className="h-8 w-8 vt-text-muted" />
          </div>
        )}
        <img
          src={imgSrc}
          alt=""
          className={cn("h-full w-full object-cover transition-all duration-500 group-hover:scale-[1.08]", imgLoaded && !imgFailed ? "opacity-100" : "opacity-0")}
          loading="lazy"
          onLoad={() => setImgLoaded(true)}
          onError={handleImgError}
        />
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 bg-[var(--gradient-1)]/20 backdrop-blur-[2px]">
          <motion.div
            initial={{ scale: 0.8 }}
            whileHover={{ scale: 1.1 }}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-white/20 backdrop-blur-md border-2 border-white/30 shadow-xl"
          >
            <PlayIcon className="h-7 w-7 text-white ml-0.5 drop-shadow-lg" />
          </motion.div>
        </div>
        {inHistory && (
          <div className="absolute left-2.5 top-2.5 rounded-lg px-2.5 py-1 text-[0.6rem] font-black font-mono uppercase tracking-wider shadow-[2px_2px_0px_var(--border)] backdrop-blur-sm" style={{background: 'var(--gradient-1)', color: 'var(--on-accent)'}}>
            Đã xem
          </div>
        )}
        <div className="absolute right-2.5 top-2.5 flex gap-2">
          {inFav && <div className="flex h-7 w-7 items-center justify-center rounded-lg shadow-[2px_2px_0px_#ec4899]" style={{background: 'linear-gradient(135deg, #EC4899, #F472B6)'}}><HeartIcon className="h-3.5 w-3.5 text-white" filled /></div>}
          {inWL && <div className="flex h-7 w-7 items-center justify-center rounded-lg shadow-[2px_2px_0px_#f59e0b]" style={{background: 'linear-gradient(135deg, #F59E0B, #FBBF24)'}}><WatchLaterIcon className="h-3.5 w-3.5 text-white" /></div>}
        </div>
      </div>
      <div className="mt-3 flex gap-3 px-1">
        <motion.button
          whileHover={{ scale: 1.05, y: -1 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => onChannel(video.channelId, video.channel)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-black font-mono shadow-[2px_2px_0px_var(--border)] transition-shadow"
          style={{background: 'var(--gradient-1)', color: 'var(--on-accent)'}}
          aria-label={`Xem kênh ${video.channel}`}
        >
          {video.channel.slice(0, 2)}
        </motion.button>
        <div className="min-w-0 flex-1 pt-0.5">
          <h4
            onClick={() => onPlay(video)}
            className="line-clamp-2 cursor-pointer text-[0.8rem] font-black leading-snug vt-text transition-colors duration-200 font-mono uppercase hover:vt-accent-text"
          >
            {video.title}
          </h4>
          <div className="mt-1 flex items-center gap-1.5">
            <button onClick={() => onChannel(video.channelId, video.channel)} className="truncate text-[0.7rem] font-bold vt-text-soft transition-colors duration-200 font-mono hover:vt-accent-text">{video.channel}</button>
            <span className="text-[0.6rem] vt-text-muted font-mono tabular-nums">• {relativeTime(video.publishedAt)}</span>
          </div>
        </div>
        <div className="flex flex-col gap-1.5 sm:opacity-0 sm:group-hover:opacity-100 transition-all duration-200">
          <motion.button
            whileTap={{ scale: 0.85 }}
            onClick={(e) => { e.stopPropagation(); onFav(video); }}
            className={cn("flex h-8 w-8 items-center justify-center border-2 rounded-xl transition-all duration-200 hover:-translate-y-0.5 shadow-[2px_2px_0px_var(--border)]", inFav ? "text-white" : "vt-bg-elevated vt-text hover:bg-[var(--accent)]/10")}
            style={inFav ? {background: 'var(--gradient-warm)', border: '2px solid var(--border)'} : {}}
            aria-label={inFav ? "Bỏ yêu thích" : "Thêm yêu thích"}
          >
            <HeartIcon className="h-4 w-4" filled={inFav} />
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.85 }}
            onClick={(e) => { e.stopPropagation(); onWL(video); }}
            className={cn("flex h-8 w-8 items-center justify-center border-2 rounded-xl transition-all duration-200 hover:-translate-y-0.5 shadow-[2px_2px_0px_var(--border)]", inWL ? "text-white" : "vt-bg-elevated vt-text hover:bg-[var(--accent)]/10")}
            style={inWL ? {background: 'var(--gradient-1)', border: '2px solid var(--border)'} : {}}
            aria-label={inWL ? "Bỏ xem sau" : "Thêm xem sau"}
          >
            <WatchLaterIcon className="h-4 w-4" />
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
});

const FeaturedVideo = React.memo(function FeaturedVideo({ video, onOpen }: any) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const fallbackIdx = useRef(0);
  const thumbUrls = useMemo(() => {
    const urls = getThumbnailFallbacks(video.id);
    if (video.thumbnail && !urls.includes(video.thumbnail)) urls.unshift(video.thumbnail);
    return urls;
  }, [video.id, video.thumbnail]);
  const [imgSrc, setImgSrc] = useState(video.thumbnail);

  const handleImgError = () => {
    fallbackIdx.current++;
    if (fallbackIdx.current < thumbUrls.length) {
      setImgSrc(thumbUrls[fallbackIdx.current]);
    } else {
      setImgFailed(true);
      setImgLoaded(true);
    }
  };

  return (
    <motion.button
      onClick={() => onOpen(video)}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="group relative w-full overflow-hidden border-2 vt-border rounded-2xl transition-all duration-300 active:scale-[0.998] shadow-[8px_8px_0px_var(--border)] hover:shadow-[12px_12px_0px_var(--shadow-md)] hover:-translate-y-1.5"
    >
      <div className="aspect-[16/9] sm:aspect-[21/9] w-full overflow-hidden vt-bg-soft relative">
        {!imgLoaded && !imgFailed && <div className="absolute inset-0 vt-shimmer" />}
        {imgFailed && (
          <div className="absolute inset-0 flex items-center justify-center" style={{background: 'var(--gradient-1)', opacity: 0.3, color: 'var(--on-accent)'}}>
            <PlayIcon className="h-12 w-12" />
          </div>
        )}
        <img
          src={imgSrc}
          className={cn("h-full w-full object-cover transition-all duration-700 group-hover:scale-105", imgLoaded && !imgFailed ? "opacity-100" : "opacity-0")}
          alt=""
          loading="lazy"
          onLoad={() => setImgLoaded(true)}
          onError={handleImgError}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)]/95 via-[var(--accent)]/40 to-transparent" />
        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-b from-transparent via-transparent to-[var(--accent)]/30" />
        <div className="absolute inset-0" style={{background: 'radial-gradient(ellipse at center, rgba(165,124,198,0.15) 0%, transparent 70%)', opacity: 0.4}} />
        <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 lg:p-10 text-left">
          <div className="flex flex-wrap items-center gap-2 mb-2 sm:mb-3">
            <span className="inline-flex items-center gap-1.5 rounded-lg px-3 sm:px-4 py-1 sm:py-1.5 text-[0.6rem] sm:text-[0.65rem] font-black font-mono uppercase tracking-widest shadow-[2px_2px_0px_var(--border)] transition-all duration-200 group-hover:-translate-y-0.5" style={{background: 'var(--gradient-1)', color: 'var(--on-accent)', border: '2px solid var(--border)'}}>
              <span className="inline-block h-1.5 w-1.5 bg-red-500 rounded-full animate-pulse" />
              [ FEATURED ]
            </span>
            <span className="inline-flex items-center gap-1 bg-black/30 backdrop-blur-sm rounded-lg px-3 py-1 text-[0.6rem] font-black font-mono uppercase tracking-widest text-white border border-white/20 shadow-[2px_2px_0px_var(--border)] transition-all duration-200 group-hover:-translate-y-0.5">
              <PlayIcon className="h-3 w-3" /> HOT
            </span>
          </div>
          <h1 className="line-clamp-2 max-w-3xl text-lg sm:text-2xl lg:text-4xl font-black tracking-tight text-white leading-tight font-mono uppercase drop-shadow-2xl">{video.title}</h1>
          <div className="mt-3 sm:mt-4 flex items-center gap-2 sm:gap-3">
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="flex h-10 sm:h-12 items-center gap-2 rounded-xl px-5 sm:px-8 text-[0.7rem] sm:text-[0.75rem] font-black font-mono uppercase tracking-widest transition-all duration-200 active:scale-95 shadow-[2px_2px_0px_var(--border)]"
              style={{background: 'white', color: 'var(--accent)'}}
            >
              <PlayIcon className="h-4 w-4 sm:h-5 sm:w-5" /> Play
            </motion.div>
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.9 }}
              className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center border-2 border-white/50 rounded-xl text-white transition-all duration-200 hover:bg-white/20 active:scale-90 shadow-[2px_2px_0px_rgba(255,255,255,0.3)]"
            >
              <HeartIcon className="h-4 w-4 sm:h-5 sm:w-5" />
            </motion.div>
          </div>
        </div>
      </div>
    </motion.button>
  );
});

function ChannelModal({ channel, onClose, onOpenVideo }: any) {
  const [tab, setTab] = useState<"videos" | "shorts" | "live" | "playlists">("videos");
  const [content, setContent] = useState<YTVideo[]>([]);
  const [loading, setLoading] = useState(false);
  const fetchTabContent = useCallback(async () => {
    setLoading(true);
    const type = tab === "shorts" ? "short" : tab === "live" ? "live" : tab === "playlists" ? "playlist" : "video";
    try {
      const result = await fetchChannelContent(channel.channelId, undefined, type as any, 16, channel.name);
      setContent(result);
    } catch { setContent([]); }
    finally { setLoading(false); }
  }, [channel.channelId, channel.name, tab]);
  useEffect(() => { fetchTabContent(); }, [fetchTabContent]);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm" onClick={e => e.target === e.currentTarget && onClose()}>
      <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", damping: 28 }} className="vt-shell flex h-[92vh] w-full max-w-[1100px] flex-col overflow-hidden">
        <div className="relative h-36 w-full shrink-0 overflow-hidden sm:h-48">
          <div className="absolute inset-0" style={{background: 'var(--gradient-1)'}} />
          <button onClick={onClose} className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center bg-[var(--on-accent)] text-[var(--accent)] border-2 vt-border rounded-xl shadow-[2px_2px_0px_var(--border)] hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] transition-all font-black text-lg">×</button>
        </div>
        <div className="relative border-b-2 vt-border vt-bg-elevated px-6 pb-4 pt-0 lg:px-12">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:gap-8">
            <div className="-mt-14 flex h-28 w-28 shrink-0 items-center justify-center border-4 vt-border rounded-2xl text-3xl font-black font-mono shadow-[4px_4px_0px_var(--border)]" style={{background: 'var(--gradient-1)', color: 'var(--on-accent)'}}>{channel.name.slice(0, 2)}</div>
            <div className="flex-1 pb-1 text-left">
              <h2 className="text-xl font-black vt-text lg:text-2xl tracking-tight leading-tight font-mono uppercase">{channel.name}</h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[0.75rem] vt-text-soft font-bold font-mono">
                <span className="text-[var(--purple)]">{channel.handle || "Official Channel"}</span>
                <span className="vt-text-muted">• {channel.subscribers} người đăng ký</span>
              </div>
              <p className="mt-2 max-w-2xl text-[0.8rem] leading-relaxed vt-text-soft opacity-80 font-mono">{channel.description}</p>
            </div>
            <div className="flex gap-2 pb-1">
              <button className="rounded-xl px-6 py-2.5 text-[0.7rem] font-black font-mono uppercase tracking-widest shadow-[2px_2px_0px_var(--border)] hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] transition-all" style={{background: 'var(--gradient-1)', color: 'var(--on-accent)'}}>Theo dõi</button>
              <a href={`https://www.youtube.com/channel/${channel.channelId}`} target="_blank" rel="noreferrer" className="flex h-10 w-10 items-center justify-center border-2 vt-border vt-bg vt-text rounded-xl hover:bg-[var(--accent)]/10 transition-all shadow-[2px_2px_0px_var(--border)]"><MonitorIcon className="h-4 w-4" /></a>
            </div>
          </div>
          <div className="mt-6 flex gap-6 overflow-x-auto [scrollbar-width:none]">
            {["videos", "shorts", "live", "playlists"].map(t => (
              <motion.button
                key={t}
                whileTap={{ scale: 0.95 }}
                onClick={() => setTab(t as any)}
                className={cn("relative pb-3 text-[0.75rem] font-black font-mono uppercase tracking-widest transition-all duration-200", tab === t ? "vt-text" : "vt-text-muted hover:vt-text")}
              >
                {t === "videos" ? "Video" : t === "shorts" ? "Shorts" : t === "live" ? "Live" : "Playlist"}
                {tab === t && (
                  <motion.div
                    className="absolute bottom-0 left-0 right-0 h-1 rounded-full"
                    style={{background: 'var(--gradient-1)'}}
                    layoutDependency={tab}
                    transition={{ duration: 0.15 }}
                  />
                )}
              </motion.button>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-6 lg:p-10 vt-bg custom-scrollbar">
          {loading ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="animate-pulse space-y-3"><div className="aspect-video border-2 border-[var(--border)] bg-[var(--bg-soft)] rounded-xl" /><div className="h-3 w-3/4 bg-[var(--bg-soft)] rounded-lg" /></div>)}</div> : content.length > 0 ? <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">{content.map((v: YTVideo, i: number) => { const isPlaylist = v.contentType === "playlist"; return <motion.div key={v.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }} onClick={() => isPlaylist ? window.open(`https://www.youtube.com/playlist?list=${v.id}`, "_blank") : onOpenVideo(v)} className="group cursor-pointer space-y-2 transition-transform hover:-translate-y-0.5 text-left"><div className="relative aspect-video overflow-hidden border-2 vt-border rounded-xl transition-all"><img src={v.thumbnail} className="h-full w-full object-cover transition-transform group-hover:scale-105" alt="" onError={(e) => { if (!e.currentTarget.dataset.fallback) { e.currentTarget.dataset.fallback = "1"; e.currentTarget.src = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`; } }} /><div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-[var(--accent)]/20">{isPlaylist ? <LibraryIcon className="h-8 w-8 text-[var(--on-accent)]" /> : <PlayIcon className="h-8 w-8 text-[var(--on-accent)]" />}</div>{isPlaylist && <div className="absolute bottom-2 right-2 vt-bg-elevated vt-text rounded-lg px-2 py-0.5 text-[0.55rem] font-black font-mono uppercase shadow-lg">{v.description}</div>}</div><div className="px-0.5"><h5 className="line-clamp-2 text-[0.8rem] font-black vt-text leading-snug group-hover:vt-accent-text transition-colors font-mono uppercase">{v.title}</h5><p className="mt-1 text-[0.65rem] vt-text-muted font-mono">{isPlaylist ? v.description : relativeTime(v.publishedAt)}</p></div></motion.div>; })}</div> : <div className="vt-panel-soft py-24 text-center"><p className="vt-kicker">Không có nội dung</p></div>}
        </div>
      </motion.div>
    </motion.div>
  );
}

function highlightText(text: string, query: string) {
  if (!query.trim()) return <>{text}</>;
  const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, "gi"));
  return <>{parts.map((part, i) => part.toLowerCase() === query.toLowerCase() ? <mark key={i} className="vt-caption-highlight">{part}</mark> : part)}</>;
}

function VideoModal({ video, onClose, onChannel, onPlayVideo }: any) {
  const playerRef = useRef<YTPlayerHandle>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  // ── Time tracking via DOM refs to avoid 10Hz re-renders ──────────────
  const currentTimeRef = useRef(0);
  const durationRef = useRef(0);
  const [duration, setDuration] = useState(0);
  // DOM refs for imperatively updating progress UI
  const progressFillRef = useRef<HTMLDivElement>(null);
  const progressBufferRef = useRef<HTMLDivElement>(null);
  const timeDisplayRef = useRef<HTMLSpanElement>(null);
  const captionOverlayRef = useRef<HTMLDivElement>(null);
  // ─────────────────────────────────────────────────────────────────────
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [showDesc, setShowDesc] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(Math.floor(Math.random() * 500) + 50);
  const [relatedVideos, setRelatedVideos] = useState<YTVideo[]>([]);
  const [showDownload, setShowDownload] = useState(false);
  const [downloadFormats, setDownloadFormats] = useState<VideoFormat[]>([]);
  const [downloadTitle, setDownloadTitle] = useState("");
  const [loadingFormats, setLoadingFormats] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const controlsTimeout = useRef<any>(null);
  const [activeCues, setActiveCues] = useState<CaptionCue[]>([]);
  const [activeBilingualCues, setActiveBilingualCues] = useState<BilingualCue[]>([]);
  const [currentBilingualCue, setCurrentBilingualCue] = useState<BilingualCue | null>(null);
  const activeBilingualCuesRef = useRef<BilingualCue[]>([]);
  const activeCuesRef = useRef<CaptionCue[]>([]);
  const currentBilingualCueRef = useRef<BilingualCue | null>(null);
  const showCaptionsRef = useRef(false);
  const [showCaptions, setShowCaptionsState] = useState(false);
  const setShowCaptions = (v: boolean) => { showCaptionsRef.current = v; setShowCaptionsState(v); };
  const [captionMode, setCaptionMode] = useState<'off' | 'single' | 'bilingual'>('off');
  const captionModeRef = useRef<'off' | 'single' | 'bilingual'>('off');
  const [captionLoading, setCaptionLoading] = useState(false);
  const [captionError, setCaptionError] = useState<string | null>(null);
  const [isAutoTranslated, setIsAutoTranslated] = useState(false);
  const [availableTracks, setAvailableTracks] = useState<CaptionTrackInfo[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<CaptionTrackInfo | null>(null);
  const [showTrackSelector, setShowTrackSelector] = useState(false);
  const trackSelectorRef = useRef<HTMLDivElement>(null);
  const [showCaptionSettings, setShowCaptionSettings] = useState(false);
  const captionSettingsRef = useRef<HTMLDivElement>(null);
  const [captionFontSize, setCaptionFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [captionPosition, setCaptionPosition] = useState<'bottom' | 'top'>('bottom');
  const [showCaptionList, setShowCaptionList] = useState(false);
  const [captionSearchQuery, setCaptionSearchQuery] = useState("");
  const [captionSearchResults, setCaptionSearchResults] = useState<Array<{ cue: BilingualCue; matchType: string }>>([]);
  const captionListRef = useRef<HTMLDivElement>(null);
  const [ambientColor, setAmbientColor] = useState("");
  const [seekDirection, setSeekDirection] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const speedMenuRef = useRef<HTMLDivElement>(null);
  const lastTapRef = useRef(0);
  const tapCountRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = video.thumbnail;
    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 1;
        canvas.height = 1;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 1, 1);
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        setAmbientColor(`rgba(${r},${g},${b},0.35)`);
      } catch {}
    };
    img.onerror = () => { if (!cancelled) setAmbientColor(""); };
    return () => { cancelled = true; };
  }, [video.thumbnail]);

  const isPlayingRef = useRef(isPlaying);
  const volumeRef2 = useRef(volume);
  const isMutedRef = useRef(isMuted);
  isPlayingRef.current = isPlaying;
  volumeRef2.current = volume;
  isMutedRef.current = isMuted;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) return;

      switch (e.key.toLowerCase()) {
        case " ":
        case "k":
          e.preventDefault();
          togglePlay();
          break;
        case "arrowleft":
          e.preventDefault();
          handleTapSeek(-5);
          break;
        case "arrowright":
          e.preventDefault();
          handleTapSeek(5);
          break;
        case "j":
          e.preventDefault();
          handleTapSeek(-10);
          break;
        case "l":
          e.preventDefault();
          handleTapSeek(10);
          break;
        case "f":
          e.preventDefault();
          handleFullscreen();
          break;
        case "m":
          e.preventDefault();
          toggleMute();
          break;
        case "arrowup":
          e.preventDefault();
          setVolume(prev => Math.min(1, prev + 0.1));
          if (playerRef.current) {
            playerRef.current.unMute();
            playerRef.current.setVolume(Math.round(Math.min(1, (volumeRef2.current + 0.1)) * 100));
          }
          setIsMuted(false);
          break;
        case "arrowdown":
          e.preventDefault();
          setVolume(prev => Math.max(0, prev - 0.1));
          if (playerRef.current) {
            if (volumeRef2.current - 0.1 <= 0) {
              playerRef.current.mute();
              setIsMuted(true);
            } else {
              playerRef.current.setVolume(Math.round(Math.max(0, volumeRef2.current - 0.1) * 100));
            }
          }
          break;
        case "escape":
          onClose();
          break;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleTapSeek = (dir: number) => {
    if (!playerRef.current) return;
    setSeekDirection(dir);
    setTimeout(() => setSeekDirection(0), 400);
    playerRef.current.seekBy(dir);
  };

  const handleDoubleTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      tapCountRef.current += 1;
      if (tapCountRef.current >= 2) {
        handleLike();
        tapCountRef.current = 0;
      }
    } else {
      tapCountRef.current = 1;
    }
    lastTapRef.current = now;
  };

  useEffect(() => {
    searchYouTube(video.title, undefined, undefined, 10)
      .then(r => setRelatedVideos(r.items.filter((v: YTVideo) => v.id !== video.id).slice(0, 8)))
      .catch(() => {});
  }, [video]);

  const fetchTracks = useCallback(async () => {
    if (availableTracks.length > 0) return availableTracks;
    setCaptionLoading(true);
    setCaptionError(null);
    try {
      const tracks = await fetchCaptionTracks(video.id);
      setAvailableTracks(tracks);
      return tracks;
    } catch (e: any) {
      setCaptionError(e.message || "Lỗi tải danh sách phụ đề");
      return [];
    } finally {
      setCaptionLoading(false);
    }
  }, [video.id, availableTracks.length]);

  const loadTrack = useCallback(async (track: CaptionTrackInfo, mode: 'single' | 'bilingual' = 'single') => {
    setCaptionLoading(true);
    setCaptionError(null);
    setIsAutoTranslated(false);
    setSelectedTrack(track);
    setShowTrackSelector(false);
    try {
      const isVietnamese = /^vi/.test(track.languageCode);

      if (mode === 'bilingual' && !isVietnamese) {
        const result = await fetchBilingualCaptions(video.id, track, "vi");
        setActiveBilingualCues(result.bilingual);
        setActiveCues(result.originalCues);
        setIsAutoTranslated(result.translatedCues.length > 0);
        setCaptionMode('bilingual');
      } else if (isVietnamese) {
        const cues = await downloadCaptions(track);
        setActiveCues(cues);
        setActiveBilingualCues(cues.map(c => ({ ...c })));
        setCaptionMode('single');
      } else {
        try {
          const translated = await downloadYouTubeTranslatedCaptions(video.id, track.languageCode, "vi");
          setActiveCues(translated);
          setActiveBilingualCues(translated.map(c => ({ ...c })));
          setIsAutoTranslated(true);
          setCaptionMode('single');
        } catch {
          const sourceCues = await downloadCaptions(track);
          const translated = await translateCues(sourceCues, track.languageCode, "vi");
          setActiveCues(translated);
          setActiveBilingualCues(translated.map(c => ({ ...c })));
          setIsAutoTranslated(true);
          setCaptionMode('single');
        }
      }
      setShowCaptions(true);
      setShowCaptionList(true);
    } catch (e: any) {
      setCaptionError(e.message || "Lỗi tải phụ đề");
    } finally {
      setCaptionLoading(false);
    }
  }, [video.id]);

  const handleToggleCaptions = async () => {
    if (showCaptions) {
      setShowCaptions(false);
      setCaptionMode('off');
      return;
    }
    if (activeCues.length > 0) {
      setShowCaptions(true);
      return;
    }
    const tracks = await fetchTracks();
    if (tracks.length === 0) return;

    const viTrack = tracks.find(t => /^vi/.test(t.languageCode));
    if (viTrack) {
      await loadTrack(viTrack, 'single');
    } else if (tracks.length === 1) {
      await loadTrack(tracks[0], 'bilingual');
    } else {
      setShowTrackSelector(true);
    }
  };

  const toggleBilingualMode = useCallback(() => {
    if (!selectedTrack || !activeCues.length) return;
    if (captionMode === 'bilingual') {
      setCaptionMode('single');
    } else if (!/^vi/.test(selectedTrack.languageCode)) {
      loadTrack(selectedTrack, 'bilingual');
    }
  }, [selectedTrack, activeCues.length, captionMode, loadTrack]);

  const handleCaptionClick = useCallback((cue: BilingualCue) => {
    if (playerRef.current) {
      playerRef.current.seekTo(cue.start);
      currentTimeRef.current = cue.start;
    }
  }, []);

  const handleDownloadSRT = useCallback(() => {
    if (activeBilingualCues.length === 0) return;
    const content = exportCuesAsSRT(activeBilingualCues, captionMode === 'bilingual');
    const safeName = video.title.replace(/[^\w\s-]/g, "").replace(/\s+/g, "_").slice(0, 40);
    downloadCaptionFile(content, `${safeName}.srt`, "text/srt");
  }, [activeBilingualCues, captionMode, video.title]);

  const handleDownloadVTT = useCallback(() => {
    if (activeBilingualCues.length === 0) return;
    const content = exportCuesAsVTT(activeBilingualCues, captionMode === 'bilingual');
    const safeName = video.title.replace(/[^\w\s-]/g, "").replace(/\s+/g, "_").slice(0, 40);
    downloadCaptionFile(content, `${safeName}.vtt`, "text/vtt");
  }, [activeBilingualCues, captionMode, video.title]);

  // Keep refs in sync with state for use inside time-update hot path
  useEffect(() => { activeBilingualCuesRef.current = activeBilingualCues; }, [activeBilingualCues]);
  useEffect(() => { activeCuesRef.current = activeCues; }, [activeCues]);
  useEffect(() => { captionModeRef.current = captionMode; }, [captionMode]);

  useEffect(() => {
    if (!captionSearchQuery.trim()) {
      setCaptionSearchResults([]);
      return;
    }
    const results = searchInCues(
      activeBilingualCues.length > 0 ? activeBilingualCues : activeCues.map(c => ({ ...c })),
      captionSearchQuery
    );
    setCaptionSearchResults(results);
  }, [captionSearchQuery, activeBilingualCues, activeCues]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (trackSelectorRef.current && !trackSelectorRef.current.contains(e.target as Node)) {
        setShowTrackSelector(false);
      }
      if (captionSettingsRef.current && !captionSettingsRef.current.contains(e.target as Node)) {
        setShowCaptionSettings(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  const handleTimeUpdate = useCallback((time: number) => {
    currentTimeRef.current = time;
    const dur = durationRef.current;

    // Update progress bar DOM directly – no React re-render
    if (dur > 0) {
      const pct = (time / dur) * 100;
      if (progressFillRef.current) progressFillRef.current.style.width = `${pct}%`;
      if (progressBufferRef.current) progressBufferRef.current.style.width = `${Math.min(pct + 15, 100)}%`;
    }
    if (timeDisplayRef.current) {
      timeDisplayRef.current.textContent = `${formatTime(time)} / ${formatTime(dur)}`;
    }

    // Lazy duration init (only triggers one setState)
    if (durationRef.current === 0 && playerRef.current) {
      const d = playerRef.current.getDuration();
      if (d > 0) { durationRef.current = d; setDuration(d); }
    }

    // Caption cue update – only setState when cue actually changes
    if (showCaptionsRef.current) {
      const biCues = activeBilingualCuesRef.current;
      const rawCues = activeCuesRef.current;
      const cues = biCues.length > 0 ? biCues : rawCues.map(c => ({ ...c } as BilingualCue));
      if (cues.length > 0) {
        const newCue = findCueAt(cues, time) as BilingualCue | null;
        if (newCue !== currentBilingualCueRef.current) {
          currentBilingualCueRef.current = newCue;
          setCurrentBilingualCue(newCue);
        }
      }
    }
  }, []);

  const handleStateChange = (state: "playing" | "paused" | "ended") => {
    setIsPlaying(state === "playing");
  };

  const togglePlay = () => {
    if (!playerRef.current) return;
    if (isPlaying) playerRef.current.pause();
    else playerRef.current.play();
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!playerRef.current || !durationRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    const newTime = percent * durationRef.current;
    playerRef.current.seekTo(newTime);
    currentTimeRef.current = newTime;
    // Update DOM immediately
    if (progressFillRef.current) progressFillRef.current.style.width = `${percent * 100}%`;
    if (timeDisplayRef.current) timeDisplayRef.current.textContent = `${formatTime(newTime)} / ${formatTime(durationRef.current)}`;
  };

  const handleVolumeChange = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const percent = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setIsMuted(percent === 0);
    setVolume(percent);
    if (playerRef.current) {
      if (percent === 0) {
        playerRef.current.setVolume(0);
        playerRef.current.mute();
      } else {
        playerRef.current.unMute();
        playerRef.current.setVolume(Math.round(percent * 100));
      }
    }
  };

  const toggleMute = () => {
    if (!playerRef.current) return;
    if (isMuted) {
      const vol = 0.8;
      setVolume(vol);
      setIsMuted(false);
      playerRef.current.unMute();
      playerRef.current.setVolume(Math.round(vol * 100));
    } else {
      setVolume(0);
      setIsMuted(true);
      playerRef.current.mute();
    }
  };

  const handleFullscreen = () => {
    if (containerRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        containerRef.current.requestFullscreen();
      }
    }
  };

  // Sync volume/mute state to player only when state changes (not during live scrubbing)
  const volumeRef = useRef(volume);
  const mutedRef = useRef(isMuted);
  useEffect(() => {
    if (volumeRef.current === volume && mutedRef.current === isMuted) return;
    volumeRef.current = volume;
    mutedRef.current = isMuted;
    if (!playerRef.current) return;
    const vol = isMuted ? 0 : Math.round(volume * 100);
    if (vol === 0 || isMuted) {
      playerRef.current.mute();
    } else {
      playerRef.current.unMute();
      playerRef.current.setVolume(vol);
    }
  }, [volume, isMuted]);

  const mouseMoveRafRef = useRef<number>(0);
  const handleMouseMove = () => {
    // Throttle via rAF to avoid thrashing setTimeout
    if (mouseMoveRafRef.current) return;
    mouseMoveRafRef.current = requestAnimationFrame(() => {
      mouseMoveRafRef.current = 0;
      setShowControls(true);
      if (controlsTimeout.current) clearTimeout(controlsTimeout.current);
      controlsTimeout.current = setTimeout(() => {
        if (isPlayingRef.current) setShowControls(false);
      }, 3000);
    });
  };

  const handleLike = () => {
    setLiked(!liked);
    setLikeCount(prev => liked ? prev - 1 : prev + 1);
  };

  const handleOpenDownload = async () => {
    setShowDownload(true);
    setLoadingFormats(true);
    setDownloadError(null);
    setDownloadFormats([]);
    try {
      const result = await fetchVideoFormats(video.id);
      setDownloadFormats(result.formats);
      setDownloadTitle(result.title);
    } catch (e: any) {
      setDownloadError(e.message || "Không thể tải thông tin video.");
    } finally {
      setLoadingFormats(false);
    }
  };

  const progress = 0; // initial value; updated imperatively via DOM refs

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] flex items-center justify-center bg-black/95" onClick={e => e.target === e.currentTarget && onClose()}>
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ type: "spring", damping: 25 }} className="vt-modal-layer relative flex h-[100dvh] w-full max-w-[1600px] flex-col overflow-hidden bg-black lg:h-[90vh] lg:rounded-2xl lg:border-2 lg:vt-border">

        {/* Close button */}
        <button onClick={onClose} className="absolute right-3 top-3 z-50 flex h-10 w-10 items-center justify-center text-white rounded-full backdrop-blur-sm border border-white/30 transition-all hover:scale-110 active:scale-90" style={{background: 'rgba(0,0,0,0.6)'}}>
          <CloseIcon className="h-5 w-5" />
        </button>

        {/* Main layout: Video + Sidebar */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">

          {/* Left: Video Player */}
          <div
            ref={containerRef}
            className="relative flex-1 min-h-0 bg-black flex flex-col group"
            onMouseMove={handleMouseMove}
            onMouseLeave={() => isPlaying && setShowControls(false)}
          >
            {/* YouTube Player */}
            <div className="flex-1 min-h-0 relative">
              <div className="vt-ambient" style={{ background: ambientColor ? `radial-gradient(ellipse at center, ${ambientColor} 0%, transparent 70%)` : 'none' }} />

              <YouTubePlayer
                ref={playerRef}
                videoId={video.id}
                onTimeUpdate={handleTimeUpdate}
                onStateChange={handleStateChange}
                onReady={() => {
                  if (playerRef.current) {
                    const d = playerRef.current.getDuration();
                    if (d > 0) { durationRef.current = d; setDuration(d); }
                    const vol = isMuted ? 0 : Math.round(volume * 100);
                    if (vol === 0) {
                      playerRef.current.setVolume(0);
                    } else {
                      playerRef.current.unMute();
                      playerRef.current.setVolume(vol);
                    }
                  }
                }}
              />

              {/* Tap zones for seek gestures */}
              <div className="vt-tap-zone">
                <div className="vt-tap-zone-left" onClick={() => handleTapSeek(-10)} />
                <div className="vt-tap-zone-center" onDoubleClick={handleDoubleTap} onClick={togglePlay} />
                <div className="vt-tap-zone-right" onClick={() => handleTapSeek(10)} />
              </div>

              {/* Seek indicator */}
              <AnimatePresence>
                {seekDirection !== 0 && (
                  <motion.div
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    className={cn(seekDirection < 0 ? "left-8" : "right-8", "vt-seek-indicator")}
                  >
                    {seekDirection < 0 ? <RewindIcon className="h-5 w-5" /> : <ForwardIcon className="h-5 w-5" />}
                    <span>{seekDirection < 0 ? "-10s" : "+10s"}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Center play/pause indicator */}
              <AnimatePresence>
                {!isPlaying && (
                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none"
                  >
                    <div className="flex h-20 w-20 items-center justify-center bg-black/50 backdrop-blur-sm rounded-full border border-white/10">
                      <PlayIcon className="h-10 w-10 text-white ml-1" />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Bilingual Caption overlay */}
              {showCaptions && currentBilingualCue && (
                <div
                  className={cn(
                    "absolute left-0 right-0 z-20 flex px-4 pointer-events-none",
                    captionPosition === 'top' ? "top-4 items-start" : "bottom-0 items-end pb-16 sm:pb-20"
                  )}
                  onClick={() => handleCaptionClick(currentBilingualCue)}
                >
                  <div className={cn(
                    "max-w-[85%] sm:max-w-[70%] vt-caption-bg rounded-2xl px-5 py-3 text-center shadow-2xl",
                    `vt-caption-${captionFontSize}`
                  )}>
                    {captionMode === 'bilingual' && currentBilingualCue.translatedText ? (
                      <div className="vt-caption-bilingual">
                        <span className="vt-caption-original">{currentBilingualCue.text}</span>
                        <span className="vt-caption-translated">{currentBilingualCue.translatedText}</span>
                      </div>
                    ) : (
                      <p className="vt-caption text-white font-bold leading-relaxed">
                        {currentBilingualCue.text}
                      </p>
                    )}
                    {isAutoTranslated && captionMode !== 'bilingual' && (
                      <span className="text-[0.55rem] text-white/40 font-mono mt-1.5 block tracking-wider uppercase">Phụ đề dịch tự động</span>
                    )}
                    {captionMode === 'bilingual' && (
                      <span className="text-[0.45rem] text-yellow-400/50 font-mono mt-1 block tracking-wider uppercase">Song ngữ</span>
                    )}
                  </div>
                </div>
              )}

              {/* Caption error */}
              {captionError && (
                <div className="absolute bottom-0 left-0 right-0 z-20 flex items-end justify-center pb-4 px-4 pointer-events-none">
                  <div className="bg-red-500/80 backdrop-blur-sm rounded-xl px-4 py-2 border border-red-400/30">
                    <p className="text-white text-xs font-mono">{captionError}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Video controls overlay */}
            <div className={cn("absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent transition-opacity duration-300 z-30", showControls ? "opacity-100" : "opacity-0 pointer-events-none")}>
              {/* Progress bar – width updated imperatively to avoid 10Hz re-renders */}
              <div className="px-4 pt-8 pb-1">
                <div className="vt-progress-track group/progress" onClick={handleSeek}>
                  <div ref={progressBufferRef} className="vt-buffered" style={{ width: "15%" }} />
                  <div ref={progressFillRef} className="vt-progress-fill" style={{ width: "0%" }}>
                    <div className="vt-progress-thumb" />
                  </div>
                </div>
              </div>

              {/* Controls row */}
              <div className="px-4 pb-4">
                <div className="vt-glass-strong rounded-2xl px-3 py-2.5 flex items-center gap-0.5 sm:gap-1">
                  <motion.button
                    whileTap={{ scale: 0.85 }}
                    onClick={togglePlay}
                    className="flex h-10 w-10 items-center justify-center text-white transition-all rounded-xl hover:bg-white/10 active:bg-white/20"
                  >
                    {isPlaying ? <PauseIcon className="h-5 w-5" /> : <PlayIcon className="h-5 w-5 ml-0.5" />}
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.85 }}
                    onClick={() => playerRef.current?.seekBy(-10)}
                    className="flex h-10 w-10 items-center justify-center text-white/70 hover:text-white transition-all rounded-xl hover:bg-white/10"
                  >
                    <RewindIcon className="h-4 w-4" />
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.85 }}
                    onClick={() => playerRef.current?.seekBy(10)}
                    className="flex h-10 w-10 items-center justify-center text-white/70 hover:text-white transition-all rounded-xl hover:bg-white/10"
                  >
                    <ForwardIcon className="h-4 w-4" />
                  </motion.button>

                  <div className="h-6 w-px bg-white/10 mx-1 sm:mx-1.5" />

                  <span ref={timeDisplayRef} className="text-white/80 text-[0.65rem] sm:text-[0.7rem] font-mono tabular-nums tracking-tight min-w-[80px] sm:min-w-[90px]">
                    0:00 / 0:00
                  </span>

                  <div className="h-6 w-px bg-white/10 mx-1 sm:mx-1.5" />

                  <div className="flex items-center gap-1 sm:gap-1.5">
                    <motion.button
                      whileTap={{ scale: 0.85 }}
                      onClick={toggleMute}
                      className="flex h-9 w-9 items-center justify-center text-white/70 hover:text-white transition-all rounded-xl hover:bg-white/10"
                    >
                      {isMuted || volume === 0 ? <VolumeMuteIcon className="h-4 w-4" /> : <VolumeIcon className="h-4 w-4" />}
                    </motion.button>
                    <div className="hidden sm:block w-20 h-1.5 bg-white/20 rounded-full cursor-pointer relative overflow-hidden group/vol" onClick={handleVolumeChange}>
                      <div className="h-full rounded-full relative transition-all duration-150" style={{ width: `${volume * 100}%`, background: 'linear-gradient(90deg, var(--accent), #ff6b6b)' }}>
                        <div className="absolute right-0 top-1/2 -translate-y-1/2 h-3.5 w-3.5 bg-white rounded-full shadow-lg opacity-0 group-hover/vol:opacity-100 transition-opacity" style={{boxShadow: '0 0 12px rgba(255,68,68,0.3)'}} />
                      </div>
                    </div>
                  </div>

                  <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
                    {/* Speed control */}
                    <div className="relative" ref={speedMenuRef}>
                      <motion.button
                        whileTap={{ scale: 0.9 }}
                        onClick={() => setShowSpeedMenu(prev => !prev)}
                        className="flex h-9 px-2 items-center justify-center text-[0.6rem] sm:text-[0.65rem] font-bold font-mono text-white/70 hover:text-white hover:bg-white/10 rounded-xl transition-all"
                      >
                        {playbackRate}x
                      </motion.button>
                      <AnimatePresence>
                        {showSpeedMenu && (
                          <motion.div
                            initial={{ opacity: 0, y: 8, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 8, scale: 0.95 }}
                            transition={{ duration: 0.12 }}
                            className="absolute bottom-full right-0 mb-2 bg-black/95 backdrop-blur-xl border border-white/10 rounded-xl p-1.5 shadow-2xl min-w-[100px]"
                          >
                            {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map(rate => (
                              <button
                                key={rate}
                                onClick={() => {
                                  setPlaybackRate(rate);
                                  setShowSpeedMenu(false);
                                  playerRef.current?.setRate(rate);
                                }}
                                className={cn(
                                  "w-full text-left px-3 py-2 rounded-lg text-[0.65rem] sm:text-[0.7rem] font-mono font-bold transition-all",
                                  playbackRate === rate
                                    ? "text-red-400 bg-white/10"
                                    : "text-white/70 hover:text-white hover:bg-white/5"
                                )}
                              >
                                {rate}x
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    {/* Caption controls group */}
                    <div className="relative flex items-center gap-0.5">
                      <motion.button
                        whileTap={{ scale: 0.9 }}
                        onClick={handleToggleCaptions}
                        className={cn("flex h-9 w-9 items-center justify-center rounded-xl transition-all", showCaptions ? "text-red-400" : "text-white/70 hover:text-white hover:bg-white/10")}
                        aria-label="Phụ đề"
                      >
                        {captionLoading ? (
                          <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        ) : (
                          <CCIcon className="h-4 w-4" />
                        )}
                      </motion.button>
                      {showCaptions && (
                        <>
                          <motion.button
                            whileTap={{ scale: 0.9 }}
                            onClick={toggleBilingualMode}
                            className={cn("flex h-9 w-9 items-center justify-center rounded-xl transition-all", captionMode === 'bilingual' ? "text-yellow-400" : "text-white/50 hover:text-white hover:bg-white/10")}
                            aria-label="Chế độ song ngữ"
                          >
                            <TranslateIcon className="h-3.5 w-3.5" />
                          </motion.button>
                          <motion.button
                            whileTap={{ scale: 0.9 }}
                            onClick={() => setShowCaptionSettings(prev => !prev)}
                            className={cn("flex h-9 w-9 items-center justify-center rounded-xl transition-all", showCaptionSettings ? "text-white" : "text-white/50 hover:text-white hover:bg-white/10")}
                            aria-label="Cài đặt phụ đề"
                          >
                            <SettingsIcon className="h-3.5 w-3.5" />
                          </motion.button>
                        </>
                      )}
                      {/* Caption settings panel */}
                      <AnimatePresence>
                        {showCaptionSettings && (
                          <motion.div
                            ref={captionSettingsRef}
                            initial={{ opacity: 0, y: 8, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 8, scale: 0.95 }}
                            transition={{ duration: 0.12 }}
                            className="vt-caption-settings"
                          >
                            <p className="vt-caption-settings-title">Cài đặt phụ đề</p>
                            <div className="vt-caption-settings-group">
                              <span className="vt-caption-settings-label">Cỡ chữ</span>
                              <div className="vt-caption-settings-row">
                                {(['sm', 'md', 'lg'] as const).map(s => (
                                  <button key={s} onClick={() => setCaptionFontSize(s)} className={cn("vt-caption-settings-btn", captionFontSize === s && "active")}>
                                    {s === 'sm' ? 'Nhỏ' : s === 'md' ? 'Vừa' : 'Lớn'}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="vt-caption-settings-group">
                              <span className="vt-caption-settings-label">Vị trí</span>
                              <div className="vt-caption-settings-row">
                                {(['bottom', 'top'] as const).map(p => (
                                  <button key={p} onClick={() => setCaptionPosition(p)} className={cn("vt-caption-settings-btn", captionPosition === p && "active")}>
                                    {p === 'bottom' ? 'Dưới' : 'Trên'}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="vt-caption-settings-group">
                              <span className="vt-caption-settings-label">Định dạng</span>
                              <div className="vt-caption-settings-row">
                                <button onClick={handleDownloadSRT} className="vt-caption-settings-btn flex items-center gap-1.5">
                                  <FileTextIcon className="h-3 w-3" /> SRT
                                </button>
                                <button onClick={handleDownloadVTT} className="vt-caption-settings-btn flex items-center gap-1.5">
                                  <FileTextIcon className="h-3 w-3" /> VTT
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                      {/* Track selector */}
                      <AnimatePresence>
                        {showTrackSelector && (
                          <motion.div
                            ref={trackSelectorRef}
                            initial={{ opacity: 0, y: 8, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 8, scale: 0.95 }}
                            transition={{ duration: 0.12 }}
                            className="vt-track-selector"
                          >
                            <p className="text-[0.55rem] font-mono text-white/40 font-bold uppercase tracking-wider px-3 py-2">Chọn ngôn ngữ phụ đề</p>
                            {availableTracks.map((track, i) => (
                              <button
                                key={i}
                                onClick={() => {
                                  const isVi = /^vi/.test(track.languageCode);
                                  loadTrack(track, isVi ? 'single' : 'bilingual');
                                }}
                                className={cn("vt-track-item", selectedTrack?.languageCode === track.languageCode && "active")}
                              >
                                <span className="vt-track-item-label">{track.languageName}</span>
                                {track.isAutoGenerated && <span className="vt-track-item-badge">Auto</span>}
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    <motion.button
                      whileTap={{ scale: 0.9 }}
                      onClick={handleFullscreen}
                      className="flex h-9 w-9 items-center justify-center text-white/70 hover:text-white transition-all rounded-xl hover:bg-white/10"
                    >
                      <FullscreenIcon className="h-4 w-4" />
                    </motion.button>
                  </div>
                </div>
              </div>
            </div>

            {/* Video info (mobile) */}
            <div className="lg:hidden absolute bottom-32 left-0 right-0 px-4 pt-12 pointer-events-none">
              <div className="flex items-center gap-3 mb-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full shadow-lg" style={{background: 'var(--gradient-1)', color: 'var(--on-accent)'}}>
                  <span className="font-black font-mono text-sm">{video.channel.slice(0, 2)}</span>
                </div>
                <div className="min-w-0">
                  <button onClick={() => onChannel(video.channelId, video.channel)} className="font-bold text-white text-sm font-mono pointer-events-auto drop-shadow-lg">{video.channel}</button>
                  <p className="text-[0.6rem] text-white/60 font-mono drop-shadow-lg">{video.channelId ? `${video.channelId.slice(0, 6)}...` : "Theo dõi"}</p>
                </div>
              </div>
              <h2 className="text-white font-bold text-sm leading-snug line-clamp-2 font-mono pointer-events-auto drop-shadow-lg">{video.title}</h2>
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={() => setShowDesc(!showDesc)}
                className="text-[0.6rem] text-white/70 mt-1 font-mono flex items-center gap-0.5 pointer-events-auto hover:text-white transition-colors"
              >
                {showDesc ? "Thu gọn" : "Xem thêm"} <ChevronDownIcon className={cn("h-3 w-3 transition-transform duration-200", showDesc && "rotate-180")} />
              </motion.button>
              <AnimatePresence>
                {showDesc && (
                  <motion.p
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="text-[0.65rem] text-white/60 mt-2 whitespace-pre-wrap font-mono pointer-events-auto leading-relaxed"
                  >
                    {video.description}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Right sidebar: Info + Comments + Related */}
          <div className="flex lg:w-[420px] flex-col border-t-2 lg:border-t-0 lg:border-l-2 vt-border bg-black vt-bg-elevated">

            {/* Video info (desktop) */}
            <div className="hidden lg:block border-b-2 vt-border p-4">
              <h2 className="text-sm font-black vt-text leading-snug font-mono uppercase line-clamp-2">{video.title}</h2>
              <div className="mt-3 flex items-center gap-3">
                <button onClick={() => onChannel(video.channelId, video.channel)} className="flex items-center gap-2 group">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center vt-accent-bg vt-on-accent rounded-full font-black font-mono text-xs">{video.channel.slice(0, 2)}</div>
                  <span className="text-[0.75rem] font-bold vt-text group-hover:vt-accent-text transition-colors font-mono">{video.channel}</span>
                </button>
                <button className="ml-auto rounded-full px-4 py-1.5 text-[0.65rem] font-black font-mono uppercase tracking-wider" style={{background: 'var(--gradient-1)', color: 'var(--on-accent)'}}>Theo dõi</button>
              </div>
              <button onClick={() => setShowDesc(!showDesc)} className="mt-3 text-[0.7rem] vt-text-muted hover:vt-text transition-colors font-mono flex items-center gap-1">
                {showDesc ? "Thu gọn" : "Xem thêm"} <ChevronDownIcon className={cn("h-3 w-3 transition-transform", showDesc && "rotate-180")} />
              </button>
              {showDesc && <p className="mt-2 text-[0.7rem] vt-text-soft leading-relaxed whitespace-pre-wrap font-mono">{video.description}</p>}

              {/* Action buttons */}
              <div className="flex items-center gap-2 mt-4 flex-wrap">
                <button onClick={handleLike} className={cn("flex items-center gap-2 rounded-full px-4 py-2 text-[0.7rem] font-bold font-mono transition-all border-2", liked ? "bg-red-500 border-red-500 text-white" : "vt-bg-elevated vt-text border-[var(--border)] hover:bg-red-500/10")}>
                  <HeartIcon className="h-4 w-4" filled={liked} /> {likeCount}
                </button>

                <button onClick={handleOpenDownload} className="flex items-center gap-2 rounded-full px-4 py-2 text-[0.7rem] font-bold font-mono vt-bg-elevated vt-text border-2 border-[var(--border)] hover:bg-emerald-500/10 hover:-translate-y-0.5 transition-all">
                  <DownloadIcon className="h-4 w-4" /> Tải xuống
                </button>
                <button className="flex items-center gap-2 rounded-full px-4 py-2 text-[0.7rem] font-bold font-mono vt-bg-elevated vt-text border-2 border-[var(--border)] hover:bg-amber-500/10 hover:-translate-y-0.5 transition-all">
                  <WatchLaterIcon className="h-4 w-4" /> Lưu
                </button>
              </div>
            </div>

            {/* Sidebar content: Related videos / Caption list */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
              {/* Sidebar tabs */}
              {(showCaptions && activeBilingualCues.length > 0) && (
                <div className="flex gap-1 mb-3 border-b-2 vt-border pb-2">
                  <button
                    onClick={() => setShowCaptionList(false)}
                    className={cn("text-[0.6rem] font-black font-mono uppercase tracking-wider px-3 py-1.5 rounded-lg transition-all", !showCaptionList ? "text-white bg-white/10" : "text-white/40 hover:text-white")}
                  >
                    Video
                  </button>
                  <button
                    onClick={() => setShowCaptionList(true)}
                    className={cn("text-[0.6rem] font-black font-mono uppercase tracking-wider px-3 py-1.5 rounded-lg transition-all", showCaptionList ? "text-red-400 bg-red-500/10" : "text-white/40 hover:text-white")}
                  >
                    <ListIcon className="h-3 w-3 inline mr-1" />Phụ đề
                  </button>
                </div>
              )}

              {showCaptionList && activeBilingualCues.length > 0 ? (
                <div>
                  {/* Caption search */}
                  <div className="vt-caption-search">
                    <SearchTextIcon className="h-3 w-3 text-white/30" />
                    <input
                      value={captionSearchQuery}
                      onChange={e => setCaptionSearchQuery(e.target.value)}
                      placeholder="Tìm trong phụ đề..."
                    />
                    {captionSearchQuery && (
                      <button onClick={() => setCaptionSearchQuery("")} className="text-white/30 hover:text-white/60 transition-colors">
                        <CloseIcon className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  {captionSearchResults.length > 0 && (
                    <p className="text-[0.5rem] text-white/30 font-mono mb-2">
                      Tìm thấy {captionSearchResults.length} kết quả
                    </p>
                  )}
                  {/* Caption list */}
                  <div ref={captionListRef} className="vt-caption-list">
                    {(captionSearchResults.length > 0 ? captionSearchResults.map(r => r.cue) : activeBilingualCues).map((cue, i) => {
                      const isActive = cue === currentBilingualCue;
                      const isSearchHit = captionSearchResults.some(r => r.cue === cue);
                      const doSearchHighlight = captionSearchQuery.trim().length > 0 && isSearchHit;
                      return (
                        <div
                          key={i}
                          onClick={() => handleCaptionClick(cue)}
                          className={cn("vt-caption-list-item", isActive && "active")}
                        >
                          <span className="vt-caption-list-time">
                            {Math.floor(cue.start / 60)}:{String(Math.floor(cue.start % 60)).padStart(2, "0")}
                          </span>
                          <div className="min-w-0 flex-1">
                            <span className="vt-caption-list-text">
                              {doSearchHighlight ? highlightText(cue.text, captionSearchQuery) : cue.text}
                            </span>
                            {captionMode === 'bilingual' && cue.translatedText && (
                              <div className="vt-caption-list-translated">
                                {doSearchHighlight ? highlightText(cue.translatedText, captionSearchQuery) : cue.translatedText}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* Related videos */
                relatedVideos.length > 0 && (
                  <div>
                    <p className="vt-kicker mb-3">[ VIDEO LIÊN QUAN ]</p>
                    <div className="space-y-3">
                      {relatedVideos.map((rv: YTVideo) => (
                        <div key={rv.id} onClick={() => onPlayVideo(rv)} className="flex gap-3 cursor-pointer group hover:bg-[var(--bg-soft)] rounded-xl p-2 transition-all">
                          <div className="relative w-40 shrink-0 aspect-video overflow-hidden rounded-xl border-2 vt-border">
                            <img src={rv.thumbnail} alt="" className="h-full w-full object-cover transition-transform group-hover:scale-105" loading="lazy" onError={(e) => { if (!e.currentTarget.dataset.fallback) { e.currentTarget.dataset.fallback = "1"; e.currentTarget.src = `https://i.ytimg.com/vi/${rv.id}/hqdefault.jpg`; } }} />
                            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/30">
                              <PlayIcon className="h-6 w-6 text-white" />
                            </div>
                          </div>
                          <div className="min-w-0 flex-1 pt-0.5">
                            <h5 className="line-clamp-2 text-[0.7rem] font-bold vt-text leading-snug group-hover:vt-accent-text transition-colors font-mono">{rv.title}</h5>
                            <p className="mt-1 text-[0.6rem] vt-text-muted font-mono">{rv.channel}</p>
                            <p className="text-[0.55rem] vt-text-muted font-mono">{relativeTime(rv.publishedAt)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Download Modal */}
      <AnimatePresence>
        {showDownload && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
            onClick={e => e.target === e.currentTarget && setShowDownload(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 40, scale: 0.96 }}
              transition={{ type: "spring", damping: 25 }}
              className="vt-shell flex w-full max-w-md flex-col overflow-hidden max-h-[80vh]"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b-2 vt-border px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl shadow-[2px_2px_0px_var(--border)]" style={{background: 'var(--gradient-1)', color: 'var(--on-accent)'}}>
                    <DownloadIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black vt-text font-mono uppercase tracking-wider">Tải xuống</h3>
                    <p className="text-[0.6rem] vt-text-muted font-mono">Chọn chất lượng để tải video</p>
                  </div>
                </div>
                <button onClick={() => setShowDownload(false)} className="flex h-8 w-8 items-center justify-center border-2 vt-border vt-bg-elevated vt-text rounded-lg hover:-translate-y-0.5 transition-all shadow-[2px_2px_0px_var(--border)]">
                  <CloseIcon className="h-4 w-4" />
                </button>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
                {loadingFormats ? (
                  <div className="py-12 text-center">
                    <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[var(--border)]" style={{borderTopColor: 'var(--accent)'}} />
                    <p className="text-sm vt-text font-mono">Đang tải thông tin...</p>
                    <p className="text-[0.6rem] vt-text-muted font-mono mt-1">Đang tìm các định dạng video</p>
                  </div>
                ) : downloadError ? (
                  <div className="py-12 text-center">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/10 border-2 border-red-500">
                      <span className="text-red-500 text-lg">!</span>
                    </div>
                    <p className="text-sm vt-text font-mono">{downloadError}</p>
                    <button onClick={handleOpenDownload} className="mt-3 px-4 py-2 rounded-xl text-[0.65rem] font-black font-mono uppercase tracking-widest shadow-[2px_2px_0px_var(--border)] hover:-translate-y-0.5 transition-all" style={{background: 'var(--gradient-1)', color: 'var(--on-accent)'}}>
                      Thử lại
                    </button>
                  </div>
                ) : downloadFormats.length === 0 ? (
                  <div className="py-12 text-center">
                    <p className="text-sm vt-text font-mono">Không tìm thấy định dạng video</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {/* Combined formats (video+audio) */}
                    {downloadFormats.filter(f => !f.isAdaptive).length > 0 && (
                      <div className="mb-4">
                        <p className="vt-kicker mb-2">Video + Âm thanh</p>
                        {downloadFormats.filter(f => !f.isAdaptive).map((fmt, i) => (
                          <FormatItem key={`fmt-${i}`} format={fmt} title={downloadTitle} />
                        ))}
                      </div>
                    )}

                    {/* Video only */}
                    {downloadFormats.filter(f => f.isAdaptive && f.type?.startsWith("video")).length > 0 && (
                      <div className="mb-4">
                        <p className="vt-kicker mb-2">Chỉ Video</p>
                        {downloadFormats.filter(f => f.isAdaptive && f.type?.startsWith("video")).slice(0, 8).map((fmt, i) => (
                          <FormatItem key={`vid-${i}`} format={fmt} title={downloadTitle} />
                        ))}
                      </div>
                    )}

                    {/* Audio only */}
                    {downloadFormats.filter(f => f.isAdaptive && f.type?.startsWith("audio")).length > 0 && (
                      <div>
                        <p className="vt-kicker mb-2">Chỉ Âm thanh</p>
                        {downloadFormats.filter(f => f.isAdaptive && f.type?.startsWith("audio")).slice(0, 5).map((fmt, i) => (
                          <FormatItem key={`aud-${i}`} format={fmt} title={downloadTitle} />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="border-t-2 vt-border px-5 py-3 text-center">
                <p className="text-[0.55rem] vt-text-muted font-mono">Lưu ý: Tải xuống chỉ dành cho mục đích cá nhân.</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function FormatItem({ format, title }: { format: VideoFormat; title: string }) {
  const getFileExtension = () => {
    if (format.container === "mp4" || format.type?.includes("mp4")) return "mp4";
    if (format.container === "webm" || format.type?.includes("webm")) return "webm";
    if (format.container === "3gpp" || format.type?.includes("3gpp")) return "3gpp";
    if (format.type?.includes("audio")) return "webm";
    return "mp4";
  };

  const getQualityLabel = () => {
    if (format.quality) return format.quality;
    if (format.resolution) return format.resolution;
    if (format.audioBitrate) return `${format.audioBitrate}kbps`;
    return format.container;
  };

  const handleDownload = async () => {
    if (!format.url) {
      alert("Không có đường dẫn tải xuống.");
      return;
    }
    try {
      const safeName = title.replace(/[^\w\s-]/g, "").replace(/\s+/g, "_").slice(0, 60);
      const ext = getFileExtension();
      const filename = `${safeName}.${ext}`;

      const res = await fetch(format.url);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      window.open(format.url, "_blank");
    }
  };

  const sizeLabel = format.contentLength
    ? `${(parseInt(format.contentLength) / (1024 * 1024)).toFixed(1)} MB`
    : "";

  const fpsLabel = format.fps ? `${format.fps}fps` : "";

  return (
    <motion.div
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      className="group flex items-center gap-3 border-2 vt-border rounded-xl p-3 transition-all duration-200 hover:shadow-[3px_3px_0px_var(--border)] cursor-pointer vt-bg-elevated"
      onClick={handleDownload}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg shadow-[2px_2px_0px_var(--border)]" style={{background: 'var(--gradient-1)', color: 'var(--on-accent)'}}>
        <DownloadIcon className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[0.7rem] font-black vt-text font-mono uppercase tracking-wider">{getQualityLabel()}</span>
          <span className="px-2 py-0.5 border-2 vt-border rounded-md text-[0.55rem] font-bold vt-text-muted font-mono uppercase">{format.container}</span>
          {fpsLabel && <span className="text-[0.55rem] vt-text-muted font-mono">{fpsLabel}</span>}
        </div>
        <p className="text-[0.6rem] vt-text-muted font-mono mt-0.5 truncate">{format.type}</p>
      </div>
      <div className="flex items-center gap-2">
        {sizeLabel && <span className="text-[0.6rem] vt-text-muted font-mono tabular-nums">{sizeLabel}</span>}
        <motion.div
          whileHover={{ scale: 1.1 }}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-[2px_2px_0px_var(--border)] opacity-0 group-hover:opacity-100 transition-all duration-200"
          style={{background: 'var(--gradient-1)', color: 'var(--on-accent)'}}
        >
          <DownloadIcon className="h-3.5 w-3.5" />
        </motion.div>
      </div>
    </motion.div>
  );
}

function ChannelsPage({ channels, onOpenChannel }: any) {
  return (
    <div className="space-y-6">
      <div className="border-2 vt-border vt-bg-soft rounded-2xl p-8 lg:p-12 relative overflow-hidden text-left shadow-[8px_8px_0px_var(--border)]">
        <div className="relative z-10">
          <p className="vt-kicker mb-2">[ NETWORK ]</p>
          <h1 className="text-3xl font-black tracking-tight sm:text-5xl leading-tight font-mono uppercase"><span className="vt-gradient-text">Top Creators</span></h1>
          <p className="mt-3 max-w-xl text-sm vt-text-soft opacity-70 font-mono">Khám phá thế giới của những nhà sáng tạo nội dung hàng đầu.</p>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {channels.map((ch: any) => (
          <motion.div
            key={ch.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            whileHover={{ y: -3 }}
            className="group overflow-hidden border-2 vt-border vt-bg rounded-2xl transition-all duration-200 shadow-[4px_4px_0px_var(--border)] hover:shadow-[6px_6px_0px_var(--shadow-md)]"
          >
            <div className="h-20 w-full" style={{background: 'var(--gradient-1)'}} />
            <div className="p-6 text-left">
              <div className="flex items-start gap-4 -mt-12">
                <motion.div
                  whileHover={{ scale: 1.08 }}
                  className="flex h-16 w-16 shrink-0 items-center justify-center border-4 vt-border rounded-2xl text-xl font-black font-mono shadow-[4px_4px_0px_var(--border)]"
                  style={{background: 'var(--gradient-1)', color: 'var(--on-accent)'}}
                >
                  {ch.name.slice(0, 2)}
                </motion.div>
                <div className="mt-12 flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 truncate">
                    <h3 className="truncate text-base font-black vt-text leading-tight font-mono uppercase">{ch.name}</h3>
                    {ch.verified && (
                      <svg className="h-4 w-4 shrink-0 text-[var(--purple)]" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2m-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                      </svg>
                    )}
                  </div>
                  <p className="text-[0.65rem] font-bold text-[var(--purple)] mt-0.5 font-mono">{ch.handle}</p>
                </div>
              </div>
              <div className="mt-4 flex justify-between border-y-2 vt-border py-3">
                <div className="text-center px-2">
                  <p className="text-base font-black vt-text tabular-nums font-mono">{ch.subscribers}</p>
                  <p className="text-[0.5rem] font-black vt-text-muted uppercase tracking-widest mt-0.5 font-mono">Fans</p>
                </div>
                <div className="text-center px-2">
                  <p className="text-base font-black vt-text tabular-nums font-mono">{ch.videoCount}</p>
                  <p className="text-[0.5rem] font-black vt-text-muted uppercase tracking-widest mt-0.5 font-mono">Vids</p>
                </div>
              </div>
              <p className="mt-3 text-[0.7rem] vt-text-soft leading-relaxed line-clamp-2 font-mono">{ch.description}</p>
              <div className="mt-3 flex gap-2">
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={() => onOpenChannel(ch)}
                  className="flex-1 rounded-xl py-2 text-[0.65rem] font-black font-mono uppercase tracking-widest transition-all duration-200 shadow-[2px_2px_0px_var(--border)] hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)]"
                  style={{background: 'var(--gradient-1)', color: 'var(--on-accent)'}}
                >
                  Xem kênh
                </motion.button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function DashboardPage({ tab, setTab, history, favorites, watchLater, onPlay, onChannel, onFav, onWL, favoriteIds, watchLaterIds, onClearHistory, onGoHome }: any) {
  const [showConfirm, setShowConfirm] = useState(false);
  const T = [{ k: "history", l: "Lịch sử", c: history.length }, { k: "favorites", l: "Yêu thích", c: favorites.length }, { k: "watchlater", l: "Xem sau", c: watchLater.length }];
  const data = tab === "history" ? history : tab === "favorites" ? favorites : watchLater;

  const totalSaved = history.length + favorites.length + watchLater.length;
  const uniqueChannels = new Set([...history, ...favorites, ...watchLater].map(v => v.channelId)).size;

  const stats = [
    { icon: <HistoryIcon className="h-4 w-4" />, label: "Đã xem", value: history.length, gradient: "var(--gradient-1)" },
    { icon: <HeartIcon className="h-4 w-4" filled />, label: "Yêu thích", value: favorites.length, gradient: "linear-gradient(135deg, #EC4899, #F472B6)" },
    { icon: <WatchLaterIcon className="h-4 w-4" />, label: "Xem sau", value: watchLater.length, gradient: "linear-gradient(135deg, #F59E0B, #FBBF24)" },
    { icon: <SubscriptionsIcon className="h-4 w-4" />, label: "Kênh", value: uniqueChannels, gradient: "var(--gradient-2)" },
  ];

  const emptyIllustrations: Record<string, string> = {
    history: "M9 12h6M12 9v6M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18",
    favorites: "M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z",
    watchlater: "M12 6v6l4 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18",
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-2 vt-border vt-bg rounded-2xl p-8 lg:p-12 relative overflow-hidden text-left shadow-[8px_8px_0px_var(--border)]">
        <div className="relative z-10">
          <p className="vt-kicker mb-2">[ PRIVATE HUB ]</p>
          <h1 className="text-3xl font-black tracking-tight sm:text-5xl leading-tight font-mono uppercase"><span className="vt-gradient-text">Your Space</span></h1>
        </div>
      </div>

      {/* Stats Overview */}
      {totalSaved > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="border-2 vt-border vt-bg-elevated rounded-xl p-4 shadow-[4px_4px_0px_var(--border)] hover:-translate-y-0.5 hover:shadow-[6px_6px_0px_var(--border)] transition-all duration-200"
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg text-white shadow-sm" style={{background: s.gradient}}>
                  {s.icon}
                </div>
                <span className="vt-kicker">{s.label}</span>
              </div>
              <p className="text-2xl font-black vt-text font-mono tabular-nums">{s.value}</p>
            </motion.div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 items-center">
        {T.map(t => (
          <motion.button
            key={t.k}
            onClick={() => setTab(t.k as DashTab)}
            className={cn("group relative flex items-center gap-3 border-2 rounded-xl px-5 py-2.5 font-black font-mono tracking-widest text-[0.7rem] uppercase transition-all duration-200 shadow-[2px_2px_0px_var(--border)]", tab === t.k ? "vt-on-accent" : "vt-bg vt-text hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)]")}
            style={tab === t.k ? {background: 'var(--gradient-1)'} : {}}
          >
            <span className="relative z-10">{t.l}</span>
            <span className={cn("relative z-10 border-2 px-2 py-0.5 text-[0.55rem] font-black tabular-nums transition-all duration-200 rounded-md", tab === t.k ? "vt-bg vt-text border-white/20" : "vt-on-accent")} style={tab !== t.k ? {background: 'var(--gradient-1)'} : {}}>{t.c}</span>
          </motion.button>
        ))}
        {tab === "history" && data.length > 0 && (
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowConfirm(true)}
            className="ml-auto flex items-center gap-1.5 border-2 border-red-500 bg-red-50 rounded-xl px-4 py-2 text-[0.7rem] font-black font-mono uppercase tracking-widest text-red-600 hover:bg-red-600 hover:text-white transition-all duration-200 shadow-[2px_2px_0px_#ef4444] dark:bg-red-950/20"
          >
            <TrashIcon className="h-4 w-4" /> Xoá
          </motion.button>
        )}
      </div>

      {/* Confirmation dialog */}
      <AnimatePresence>
        {showConfirm && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="vt-panel-soft p-4 flex items-center justify-between gap-4">
            <p className="text-[0.75rem] font-bold vt-text font-mono">Xoá toàn bộ lịch sử xem?</p>
            <div className="flex gap-2">
              <button onClick={() => setShowConfirm(false)} className="vt-pill px-4 py-1.5 text-[0.65rem] font-black font-mono uppercase tracking-wider vt-text hover:-translate-y-0.5 transition-all shadow-[2px_2px_0px_var(--border)]">Huỷ</button>
              <button onClick={() => { onClearHistory(); setShowConfirm(false); }} className="border-2 border-red-500 bg-red-500 text-white rounded-xl px-4 py-1.5 text-[0.65rem] font-black font-mono uppercase tracking-wider hover:-translate-y-0.5 transition-all shadow-[2px_2px_0px_#ef4444]">Xác nhận</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {data.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="border-2 border-dashed vt-border rounded-2xl p-12 lg:p-16 text-center vt-bg-soft"
        >
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.1, type: "spring", stiffness: 200 }}
            className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-2xl border-2 border-[var(--border)] vt-bg-elevated shadow-[4px_4px_0px_var(--border)]"
          >
            <svg viewBox="0 0 24 24" className="h-10 w-10 vt-text-muted fill-none stroke-current stroke-[1.5] stroke-linecap-round stroke-linejoin-round">
              <path d={emptyIllustrations[tab]} />
            </svg>
          </motion.div>
          <p className="text-lg font-black vt-text tracking-tight font-mono uppercase">Chưa có dữ liệu</p>
          <p className="mt-1 text-sm vt-text-muted font-mono">Bắt đầu khám phá video ngay!</p>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onGoHome}
            className="inline-flex mt-6 rounded-xl px-6 py-2.5 text-[0.7rem] font-black font-mono uppercase tracking-widest transition-all duration-200 shadow-[2px_2px_0px_var(--border)] hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)]"
            style={{background: 'var(--gradient-1)', color: 'var(--on-accent)'}}
          >
            Khám phá
          </motion.button>
        </motion.div>
      ) : (
        <div className="grid gap-x-5 gap-y-6 md:grid-cols-2 2xl:grid-cols-3">
          {data.map((v: any, i: number) => <VideoCard key={`${v.id}-${i}`} video={v} index={i} onPlay={onPlay} onChannel={onChannel} inHistory={true} inFav={favoriteIds.has(v.id)} inWL={watchLaterIds.has(v.id)} onFav={onFav} onWL={onWL} />)}
        </div>
      )}
    </div>
  );
}

function GridSkeleton() {
  const shimmer = "vt-shimmer rounded-lg";
  return (
    <div className="grid gap-x-5 gap-y-6 md:grid-cols-2 2xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05 }}
          className="space-y-3"
        >
          <div className="aspect-video w-full border-2 border-[var(--border)] rounded-xl overflow-hidden">
            <div className="h-full w-full" style={{ background: "var(--bg-soft)" }}>
              <div className="vt-shimmer h-full w-full" />
            </div>
          </div>
          <div className="flex gap-3 px-1">
            <div className="h-10 w-10 border-2 border-[var(--border)] rounded-xl overflow-hidden shrink-0">
              <div className="vt-shimmer h-full w-full" />
            </div>
            <div className="flex-1 space-y-2 pt-1">
              <div className={`h-3 ${i % 2 === 0 ? "w-3/4" : "w-2/3"} ${shimmer}`} />
              <div className={`h-2.5 ${i % 2 === 0 ? "w-1/2" : "w-2/5"} ${shimmer}`} />
              <div className={`h-2 w-1/4 ${shimmer}`} />
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

function ShortsPage({ shorts, loading, error, onPlay }: any) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [animatingLike, setAnimatingLike] = useState<string | null>(null);
  const [floatHearts, setFloatHearts] = useState<Array<{ id: string; x: number; y: number }>>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef(0);
  const touchDiff = useRef(0);
  const lastTapRef = useRef(0);
  const containerTapRef = useRef<HTMLDivElement>(null);
  const [longPress, setLongPress] = useState(false);
  const longPressTimer = useRef<any>(null);

  const toggleLike = (id: string, doubleTap?: boolean) => {
    setLiked(prev => {
      const next = new Set(prev);
      if (!next.has(id)) {
        next.add(id);
        setAnimatingLike(id);
        setTimeout(() => setAnimatingLike(null), 600);
        if (doubleTap && containerTapRef.current) {
          const rect = containerTapRef.current.getBoundingClientRect();
          const heart = { id: `${id}-${Date.now()}`, x: rect.width / 2 - 40, y: rect.height / 2 - 40 };
          setFloatHearts(prev => [...prev.slice(-4), heart]);
          setTimeout(() => setFloatHearts(prev => prev.filter(h => h.id !== heart.id)), 800);
        }
      }
      return next;
    });
  };

  const handleScroll = () => {
    if (!containerRef.current) return;
    const { scrollTop, clientHeight } = containerRef.current;
    const ratio = scrollTop / clientHeight;
    const newIndex = Math.round(ratio);
    if (newIndex !== currentIndex && newIndex >= 0 && newIndex < shorts.length) {
      setCurrentIndex(newIndex);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
    longPressTimer.current = setTimeout(() => setLongPress(true), 500);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchDiff.current = e.touches[0].clientY - touchStartY.current;
    if (Math.abs(touchDiff.current) > 10) {
      clearTimeout(longPressTimer.current);
    }
  };

  const handleTouchEnd = () => {
    clearTimeout(longPressTimer.current);
    if (longPress) {
      setLongPress(false);
      return;
    }
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      if (shorts[currentIndex]) {
        toggleLike(shorts[currentIndex].id, true);
      }
      lastTapRef.current = 0;
      return;
    }
    lastTapRef.current = now;

    if (Math.abs(touchDiff.current) > 50) {
      const dir = touchDiff.current > 0 ? -1 : 1;
      const target = currentIndex + dir;
      if (target >= 0 && target < shorts.length && containerRef.current) {
        const height = containerRef.current.clientHeight;
        containerRef.current.scrollTo({ top: target * height, behavior: "smooth" });
        setCurrentIndex(target);
      }
    }
    touchDiff.current = 0;
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        const container = containerRef.current;
        if (!container) return;
        const height = container.clientHeight;
        const dir = e.key === "ArrowDown" ? 1 : -1;
        const target = currentIndex + dir;
        if (target >= 0 && target < shorts.length) {
          container.scrollTo({ top: target * height, behavior: "smooth" });
          setCurrentIndex(target);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentIndex, shorts.length]);

  if (loading) return <ShortsSkeleton />;
  if (error) return <div className="p-4 border-2 border-red-500 bg-red-50 dark:bg-red-950/20 text-red-600 font-black font-mono text-sm uppercase tracking-wider rounded-xl shadow-[4px_4px_0px_#ef4444]">{error}</div>;
  if (!shorts.length) return <div className="vt-panel-soft py-24 text-center"><p className="vt-kicker">Không có shorts</p></div>;

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative h-[calc(100dvh-64px)] lg:h-[calc(100dvh-64px)] overflow-y-scroll snap-y snap-mandatory scroll-smooth"
      style={{ scrollbarWidth: "none" }}
    >
      {/* Progress dots */}
      {shorts.length > 1 && (
        <div className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none">
          {shorts.map((_: any, i: number) => (
            <motion.div
              key={i}
              animate={{
                scale: i === currentIndex ? 1 : 0.6,
                opacity: i === currentIndex ? 1 : 0.4,
              }}
              transition={{ duration: 0.3 }}
              className={cn(
                "rounded-full transition-all duration-300",
                i === currentIndex
                  ? "h-6 w-1.5 bg-white"
                  : "h-1.5 w-1.5 bg-white/50"
              )}
            />
          ))}
        </div>
      )}

      {shorts.map((v: YTVideo, i: number) => {
        const isNearby = Math.abs(i - currentIndex) <= 1;
        return (
          <div
            key={`${v.id}-${i}`}
            ref={i === currentIndex ? containerTapRef : undefined}
            className="snap-container h-full w-full snap-start snap-always relative flex items-center justify-center bg-black"
          >
            {/* Video Background - lazy load nearby only */}
            <div className="absolute inset-0 flex items-center justify-center bg-black">
              {isNearby ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=${i === currentIndex ? 1 : 0}&mute=1&rel=0&controls=0&modestbranding=1&loop=1&playsinline=1&playlist=${v.id}`}
                  className="h-full w-full object-cover"
                  allow="autoplay; encrypted-media; fullscreen"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  title={v.title}
                  style={{ maxWidth: "100%", maxHeight: "100%" }}
                />
              ) : (
                <img
                  src={v.thumbnail}
                  alt=""
                  className="h-full w-full object-cover blur-sm"
                  onError={(e) => { if (!e.currentTarget.dataset.fallback) { e.currentTarget.dataset.fallback = "1"; e.currentTarget.src = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`; } }}
                />
              )}
            </div>

            {/* Floating heart animation on double-tap */}
            {floatHearts.map(h => (
              <motion.div
                key={h.id}
                initial={{ opacity: 1, scale: 0, x: h.x, y: h.y }}
                animate={{ opacity: 0, scale: 1.5, y: h.y - 120 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="absolute z-30 pointer-events-none"
              >
                <HeartIcon className="h-20 w-20 text-red-500" filled />
              </motion.div>
            ))}

            {/* Gradient overlays */}
            <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/70 pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

            {/* Right side action buttons */}
            <div className="absolute right-3 bottom-28 lg:right-6 flex flex-col items-center gap-4 z-10">
              {/* Channel avatar */}
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => onPlay(v)}
                className="relative mb-1"
              >
                <div className="flex h-12 w-12 items-center justify-center bg-white/10 backdrop-blur-md text-white font-black font-mono text-sm rounded-full border-2 border-white/30 shadow-lg hover:border-white/60 transition-all">
                  {v.channel.slice(0, 2)}
                </div>
                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex h-5 w-5 items-center justify-center rounded-full border-2 border-black" style={{background: 'linear-gradient(135deg, var(--accent), #ff6b6b)'}}>
                  <span className="text-white text-[0.5rem] font-bold">+</span>
                </div>
              </motion.button>

              {/* Like */}
              <motion.button
                whileTap={{ scale: 0.85 }}
                onClick={() => toggleLike(v.id)}
                className="flex flex-col items-center gap-1 relative"
              >
                <div className={cn(
                  "flex h-11 w-11 items-center justify-center rounded-full transition-all duration-200 backdrop-blur-md",
                  liked.has(v.id) ? "shadow-lg" : "bg-white/10 hover:bg-white/20"
                )} style={liked.has(v.id) ? {background: 'linear-gradient(135deg, #ff4444, #ff6b6b)', boxShadow: '0 8px 24px rgba(255,68,68,0.3)'} : {}}>
                  <motion.div
                    key={liked.has(v.id) ? "liked" : "unliked"}
                    initial={animatingLike === v.id ? { scale: 0 } : undefined}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 400, damping: 15 }}
                  >
                    <HeartIcon className="h-6 w-6 text-white" filled={liked.has(v.id)} />
                  </motion.div>
                </div>
                <span className="text-white/80 text-[0.55rem] font-bold font-mono tabular-nums">{liked.has(v.id) ? "1" : "0"}</span>
              </motion.button>

              {/* Comment */}
              <motion.button
                whileTap={{ scale: 0.85 }}
                onClick={() => onPlay(v)}
                className="flex flex-col items-center gap-1"
              >
                <div className="flex h-11 w-11 items-center justify-center bg-white/10 backdrop-blur-md rounded-full hover:bg-white/20 transition-all">
                  <MessageIcon className="h-6 w-6 text-white" />
                </div>
                <span className="text-white/80 text-[0.55rem] font-bold font-mono">0</span>
              </motion.button>

              {/* Share / More */}
              <motion.button
                whileTap={{ scale: 0.85 }}
                className="flex flex-col items-center gap-1"
              >
                <div className="flex h-11 w-11 items-center justify-center bg-white/10 backdrop-blur-md rounded-full hover:bg-white/20 transition-all">
                  <ShareIcon className="h-5 w-5 text-white" />
                </div>
              </motion.button>
            </div>

            {/* Bottom info */}
            <div className="absolute bottom-6 left-4 right-20 lg:left-6 lg:right-28 z-10">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-white font-bold text-sm font-mono drop-shadow-lg">@{v.channel}</span>
                <span className="px-3 py-0.5 rounded-full text-white text-[0.55rem] font-bold font-mono border border-white/10 hover:bg-white/25 transition-all cursor-pointer" style={{background: 'linear-gradient(135deg, var(--accent), #ff6b6b)'}}>Theo dõi</span>
              </div>
              <h3 className="text-white font-bold text-sm leading-snug line-clamp-2 font-mono drop-shadow-lg mb-2">{v.title}</h3>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 bg-white/10 backdrop-blur-sm rounded-full px-3 py-1">
                  <PlayIcon className="h-3 w-3 text-white" />
                  <span className="text-white/80 text-[0.55rem] font-bold font-mono">Xem video</span>
                </div>
              </div>
            </div>

            {/* Active indicator bar */}
            <div className="absolute bottom-0 left-0 right-0 z-10">
              <div className="h-0.5 bg-white/20">
                <div
                  className={cn(
                    "h-full bg-red-500 transition-all duration-300",
                    i === currentIndex ? "w-full opacity-100" : "w-0 opacity-0"
                  )}
                />
              </div>
            </div>

            {/* Tap overlay */}
            <div className="absolute inset-0 z-5" onClick={() => onPlay(v)} />
          </div>
        );
      })}
    </div>
  );
}

function ShortsSkeleton() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex h-[calc(100dvh-64px)] gap-4 overflow-hidden"
    >
      <div className="flex-1 flex items-center justify-center">
        <div className="relative w-full max-w-[400px] aspect-[9/16] border-2 border-[var(--border)] rounded-2xl overflow-hidden bg-[var(--bg-soft)]">
          <div className="vt-shimmer h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/30" />
          <div className="absolute bottom-0 left-0 right-0 p-6 space-y-3">
            <div className="vt-shimmer h-4 w-1/3 rounded-lg" />
            <div className="vt-shimmer h-3 w-2/3 rounded-lg" />
            <div className="vt-shimmer h-3 w-1/2 rounded-lg" />
          </div>
          <div className="absolute right-4 bottom-24 space-y-4">
            {[1, 2, 3].map(i => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.1 }}
              >
                <div className="vt-shimmer h-11 w-11 rounded-full" />
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function NavButton({ item, active, onClick }: any) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className={cn("group flex w-full items-center gap-3 px-3 py-2.5 border-2 rounded-xl font-mono text-[0.75rem] font-black uppercase tracking-widest transition-all duration-200", active ? "vt-on-accent border-[var(--border)] shadow-[2px_2px_0px_var(--border)]" : "border-transparent vt-text hover:border-[var(--border)] hover:shadow-[2px_2px_0px_var(--border)] hover:-translate-y-0.5")}
      style={active ? {background: 'var(--gradient-1)', border: '2px solid var(--border)'} : {}}
    >
      <NavIcon name={item.icon} active={active} />
      <span className="flex-1 text-left">{item.label}</span>
    </motion.button>
  );
}

function NavIcon({ name, active }: any) {
  const c = cn("h-4 w-4 shrink-0 transition-all duration-200", active ? "vt-on-accent scale-110" : "vt-text-muted group-hover:vt-text");
  if (name === "home") return <HomeIcon className={c} />;
  if (name === "shorts") return <ShortsIcon className={c} />;
  if (name === "subscriptions") return <SubscriptionsIcon className={c} />;
  if (name === "library") return <LibraryIcon className={c} />;
  return <DashboardIcon className={c} />;
}

function OnboardingModal({ onSubmit, currentTopics }: { onSubmit: (topics: string[]) => void; currentTopics: string[]; onClose?: () => void }) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(currentTopics));
  const [customInput, setCustomInput] = useState("");
  const MAX = 20;

  const toggleTopic = (topic: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(topic)) {
        next.delete(topic);
      } else if (next.size < MAX) {
        next.add(topic);
      }
      return next;
    });
  };

  const addCustom = () => {
    const val = customInput.trim();
    if (!val || selected.has(val) || selected.size >= MAX) return;
    setSelected(prev => new Set([...prev, val]));
    setCustomInput("");
  };

  const handleSkip = () => {
    onSubmit(["Anime", "Gaming", "Âm nhạc", "Tech", "Phim"]);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 40, scale: 0.96 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="vt-shell flex w-full max-w-lg flex-col overflow-hidden max-h-[90vh]"
      >
        {/* Header */}
        <div className="relative px-6 pt-8 pb-4 text-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 20, delay: 0.05 }}
            className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl shadow-[4px_4px_0px_var(--border)]"
            style={{background: 'var(--gradient-1)', color: 'var(--on-accent)'}}
          >
            <PlayIcon className="h-8 w-8" />
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-xl font-black vt-text tracking-tight font-mono uppercase"
          >
            Chào mừng đến ViewTUBE
          </motion.h2>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 }}
            className="mt-2 text-sm vt-text-soft font-mono"
          >
            Chọn tối đa {MAX} chủ đề bạn quan tâm để chúng tôi gợi ý nội dung phù hợp
          </motion.p>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="mt-3 flex items-center justify-center gap-2"
          >
            <div className="flex gap-1">
              {Array.from({ length: MAX }).map((_, i) => (
                <div
                  key={i}
                  className={cn(
                    "h-1.5 w-8 rounded-full transition-all duration-300",
                    i < selected.size ? "" : "bg-[var(--bg-soft)] border border-[var(--border)]"
                  )}
                  style={i < selected.size ? {background: 'var(--gradient-1)'} : {}}
                />
              ))}
            </div>
            <span className="text-[0.65rem] font-black font-mono vt-text-muted uppercase tracking-wider tabular-nums">{selected.size}/{MAX}</span>
          </motion.div>
        </div>

        {/* Topic grid */}
        <div className="flex-1 overflow-y-auto px-6 pb-4 custom-scrollbar">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="flex flex-wrap gap-2 justify-center"
          >
            {SUGGESTED_TOPICS.map((topic, idx) => (
              <motion.button
                key={topic}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.05 * idx + 0.2 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => toggleTopic(topic)}
                disabled={!selected.has(topic) && selected.size >= MAX}
                className={cn(
                  "vt-pill px-4 py-2 text-[0.7rem] font-black font-mono uppercase tracking-widest transition-all duration-200 shadow-[2px_2px_0px_var(--border)]",
                  selected.has(topic)
                    ? "vt-on-accent"
                    : !selected.has(topic) && selected.size >= MAX
                    ? "vt-bg-soft vt-text-muted opacity-50 cursor-not-allowed shadow-none"
                    : "vt-bg-elevated vt-text hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)]"
                )}
                style={selected.has(topic) ? {background: 'var(--gradient-1)'} : {}}
              >
                {selected.has(topic) && <span className="mr-1">&#10003;</span>}
                {topic}
              </motion.button>
            ))}
          </motion.div>

          {/* Custom topic input */}
          {selected.size < MAX && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
              className="mt-4 flex gap-2"
            >
              <div className="flex-1 relative">
                <input
                  value={customInput}
                  onChange={e => setCustomInput(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && addCustom()}
                  className="w-full bg-transparent border-2 vt-border rounded-xl px-4 py-2.5 text-[0.75rem] vt-text outline-none focus:shadow-[2px_2px_0px_var(--border)] transition-all duration-200 font-mono"
                  placeholder="Thêm chủ đề tùy ý..."
                />
              </div>
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={addCustom}
                disabled={!customInput.trim() || selected.size >= MAX}
                className={cn("vt-pill px-5 py-2.5 text-[0.7rem] font-black font-mono uppercase tracking-widest transition-all duration-200 shadow-[2px_2px_0px_var(--border)]", customInput.trim() && selected.size < MAX ? "vt-accent-bg vt-on-accent hover:-translate-y-0.5" : "vt-bg-soft vt-text-muted")}
              >
                Thêm
              </motion.button>
            </motion.div>
          )}

          {/* Selected topics preview */}
          {selected.size > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="mt-4 pt-4 border-t-2 border-[var(--border)]"
            >
              <p className="vt-kicker mb-2 text-center">Chủ đề đã chọn</p>
              <div className="flex flex-wrap gap-2 justify-center">
                {[...selected].map(t => (
                  <motion.span
                    key={t}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.65rem] font-black font-mono uppercase tracking-wider shadow-[2px_2px_0px_var(--border)]"
                    style={{background: 'var(--gradient-1)', color: 'var(--on-accent)'}}
                  >
                    {t}
                    <button onClick={() => toggleTopic(t)} className="flex h-4 w-4 items-center justify-center rounded-full bg-white/20 hover:bg-white/40 transition-colors text-[0.5rem]">&#10005;</button>
                  </motion.span>
                ))}
              </div>
            </motion.div>
          )}
        </div>

        {/* Actions */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="border-t-2 vt-border px-6 py-4 flex gap-3"
        >
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={handleSkip}
            className="flex-1 vt-pill py-3 text-[0.7rem] font-black font-mono uppercase tracking-widest vt-text hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] transition-all duration-200 shadow-[2px_2px_0px_var(--border)] active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)]"
          >
            Bỏ qua
          </motion.button>
          <motion.button
            whileTap={selected.size > 0 ? { scale: 0.97 } : {}}
            onClick={() => onSubmit([...selected])}
            disabled={selected.size === 0}
            className={cn("flex-1 py-3 rounded-xl text-[0.7rem] font-black font-mono uppercase tracking-widest transition-all duration-200 border-2 vt-border shadow-[2px_2px_0px_var(--border)]", selected.size > 0 ? "vt-on-accent hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_var(--border)] active:translate-y-0 active:shadow-[1px_1px_0px_var(--border)]" : "vt-bg-soft vt-text-muted cursor-not-allowed shadow-none")}
            style={selected.size > 0 ? {background: 'var(--gradient-1)'} : {}}
          >
            {selected.size > 0 ? "Bắt đầu khám phá" : "Chọn ít nhất 1 chủ đề"}
          </motion.button>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
