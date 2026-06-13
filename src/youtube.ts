const HEADERS = { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36" };

const PIPED_INSTANCES = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://pipedapi.r4fo.com",
  "https://piped-api.lunar.icu",
];

const INVIDIOUS_INSTANCES = [
  "https://yt.chocolatemoo53.com",
  "https://inv.thepixora.com",
  "https://invidious.nerdvpn.de",
  "https://invidious.tiekoetter.com",
  "https://inv.nadeko.net",
  "https://invidious.f5.si",
];

let workingPiped: string | null = null;
let workingInvidious: string | null = null;

export type YTVideo = {
  id: string;
  title: string;
  channel: string;
  channelId: string;
  publishedAt: string;
  thumbnail: string;
  description: string;
  contentType?: "video" | "short" | "live" | "playlist";
};

export type SearchResult = {
  items: YTVideo[];
  nextPageToken: string | null;
};

export type SearchFilters = {
  order?: "relevance" | "date" | "viewCount" | "rating";
  videoDuration?: "any" | "short" | "medium" | "long";
};

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function tryFetch(url: string, timeoutMs: number): Promise<Response | null> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, { signal: controller.signal, headers: HEADERS });
    clearTimeout(timeoutId);
    return res.ok ? res : null;
  } catch {
    return null;
  }
}

function extractVideoId(url: string): string {
  const m = url.match(/(?:watch\?v=|v=|youtu\.be\/|\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : url;
}

/* ────────── PIPED API ────────── */

function buildPipedUrls(endpoint: string): string[] {
  const urls: string[] = [];
  const instances = shuffleArray(PIPED_INSTANCES);

  if (workingPiped) {
    urls.push(`${workingPiped}${endpoint}`);
    for (const proxy of CORS_PROXIES) {
      urls.push(`${proxy}${encodeURIComponent(`${workingPiped}${endpoint}`)}`);
    }
  }

  for (const instance of instances) {
    if (instance === workingPiped) continue;
    urls.push(`${instance}${endpoint}`);
    for (const proxy of CORS_PROXIES) {
      urls.push(`${proxy}${encodeURIComponent(`${instance}${endpoint}`)}`);
    }
  }

  return [...new Set(urls)];
}

async function fetchPiped(endpoint: string) {
  const urls = buildPipedUrls(endpoint);

  for (const url of urls) {
    const res = await tryFetch(url, 5000);
    if (!res) continue;

    let data: any;
    try {
      data = await res.json();
    } catch {
      continue;
    }
    const u = new URL(url);
    const isProxy = CORS_PROXIES.some(p => url.startsWith(p));
    if (isProxy) {
      const decoded = decodeURIComponent(url.replace(/^https?:\/\/[^\/]+\/[^?]+\?/, ""));
      const match = PIPED_INSTANCES.find(i => decoded.startsWith(i));
      if (match) workingPiped = match;
    } else {
      workingPiped = `${u.protocol}//${u.host}`;
    }
    return data;
  }
  throw new Error("Cannot connect to Piped API servers.");
}

function mapPipedVideo(item: any): YTVideo {
  return {
    id: item.url ? extractVideoId(item.url) : item.videoId || "",
    title: item.title || "",
    channel: item.uploaderName || item.uploader || item.author || "",
    channelId: item.uploaderUrl
      ? extractVideoId(item.uploaderUrl) || item.uploaderUrl.replace(/\/channel\//, "")
      : item.authorId || "",
    publishedAt: item.uploadedDate
      ? new Date(item.uploadedDate * 1000).toISOString()
      : item.uploadDate
      ? new Date(item.uploadDate).toISOString()
      : new Date().toISOString(),
    thumbnail: item.thumbnail || item.thumbnailUrl || "",
    description: item.shortDescription || item.description || "",
  };
}

function mapPipedChannelItem(item: any): YTVideo {
  return {
    id: item.url ? extractVideoId(item.url) : "",
    title: item.title || "",
    channel: item.uploaderName || item.uploader || "",
    channelId: item.uploaderUrl
      ? item.uploaderUrl.replace(/\/channel\//, "")
      : "",
    publishedAt: item.uploadedDate
      ? new Date(item.uploadedDate * 1000).toISOString()
      : "",
    thumbnail: item.thumbnail || "",
    description: item.shortDescription || "",
  };
}

/* ────────── SEARCH ────────── */

export async function searchYouTube(
  query: string,
  _apiKey?: string,
  pageToken?: string,
  _maxResults = 12,
  _filters?: SearchFilters
): Promise<SearchResult> {
  try {
    let endpoint = `/search?q=${encodeURIComponent(query)}&filter=videos`;
    if (_filters?.order === "date") endpoint += "&sort=date";
    if (_filters?.order === "viewCount") endpoint += "&sort=views";
    if (_filters?.videoDuration === "short") endpoint += "&duration=short";
    if (_filters?.videoDuration === "long") endpoint += "&duration=long";
    if (pageToken) endpoint += `&nextpage=${encodeURIComponent(pageToken)}`;

    const data = await fetchPiped(endpoint);
    const itemsData: any[] = data?.items ?? [];

    const items: YTVideo[] = itemsData.map(mapPipedVideo);
    return { items: items.slice(0, _maxResults), nextPageToken: data.nextpage || null };
  } catch {
    // Fallback to Invidious only when Piped is unreachable
    try {
      return await searchYouTubeInvidious(query, pageToken, _maxResults, _filters);
    } catch {
      // Both failed, return empty
      return { items: [], nextPageToken: null };
    }
  }
}

async function searchYouTubeInvidious(
  query: string,
  pageToken?: string,
  _maxResults = 12,
  _filters?: SearchFilters
): Promise<SearchResult> {
  let endpoint = `/api/v1/search?q=${encodeURIComponent(query)}&type=video`;
  if (_filters?.order) endpoint += `&sort_by=${_filters.order}`;
  if (_filters?.videoDuration && _filters.videoDuration !== "any") endpoint += `&duration=${_filters.videoDuration}`;
  if (pageToken) endpoint += `&page=${pageToken}`;

  const data = await fetchInvidious(endpoint);
  const itemsData = normalizeArray(data);

  const items: YTVideo[] = (itemsData || []).map((item: any) => ({
    id: item.videoId,
    title: item.title,
    channel: item.author,
    channelId: item.authorId,
    publishedAt: item.published ? new Date(item.published * 1000).toISOString() : new Date().toISOString(),
    thumbnail: item.videoThumbnails?.find((t: any) => t.quality === "high" || t.quality === "maxres")?.url || item.videoThumbnails?.[0]?.url || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
    description: item.description || ""
  }));

  return { items: items.slice(0, _maxResults), nextPageToken: items.length >= _maxResults ? "next" : null };
}

/* ────────── CHANNEL CONTENT ────────── */

export async function fetchChannelContent(
  channelId: string,
  _apiKey?: string,
  _type: "video" | "short" | "live" | "playlist" = "video",
  _maxResults = 15,
  _channelName?: string
): Promise<YTVideo[]> {
  try {
    return await fetchChannelContentPiped(channelId, _type, _maxResults, _channelName);
  } catch {
    try {
      return await fetchChannelContentInvidious(channelId, _type, _maxResults, _channelName);
    } catch {
      return [];
    }
  }
}

async function fetchChannelContentPiped(
  channelId: string,
  _type: string,
  _maxResults: number,
  _channelName?: string
): Promise<YTVideo[]> {
  if (_type === "playlist") {
    const data = await fetchPiped(`/channel/${channelId}`);
    const playlists: any[] = data?.playlists ?? [];
    return playlists.slice(0, _maxResults).map((item: any) => ({
      id: item.url ? extractVideoId(item.url) : "",
      title: item.name || item.title || "",
      channel: _channelName || data?.name || "",
      channelId,
      publishedAt: "",
      thumbnail: item.thumbnail || item.thumbnailUrl || item.iconUrl || "",
      description: `${item.videos || item.videoCount || 0} video`,
      contentType: "playlist" as const,
    }));
  }

  if (_type === "short") {
    const data = await fetchPiped(`/channel/${channelId}`);
    const shorts: any[] = data?.relatedStreams?.filter((s: any) => s.isShort) ?? [];
    if (shorts.length > 0) {
      return shorts.slice(0, _maxResults).map(mapPipedChannelItem);
    }
  }

  const endpoint = _type === "live"
    ? `/channel/${channelId}`
    : `/channel/${channelId}/videos`;

  const data = await fetchPiped(endpoint);
  const items: any[] = [];

  if (_type === "live") {
    const livestreams: any[] = data?.relatedStreams?.filter((s: any) => s.isLive) ?? [];
    items.push(...livestreams);
  }

  if (data?.items && Array.isArray(data.items)) {
    items.push(...data.items);
  }
  if (data?.relatedStreams && Array.isArray(data.relatedStreams)) {
    items.push(...data.relatedStreams.filter((s: any) => !s.isShort && !s.isLive));
  }
  if (data?.videos && Array.isArray(data.videos)) {
    items.push(...data.videos);
  }

  if (items.length === 0) throw new Error("No channel content from Piped");
  return items.slice(0, _maxResults).map(mapPipedChannelItem);
}

async function fetchChannelContentInvidious(
  channelId: string,
  _type: string,
  _maxResults: number,
  _channelName?: string
): Promise<YTVideo[]> {
  try {
    if (_type === "live") {
      try {
        const { data } = await fetchInvidious(`/api/v1/channels/${channelId}/streams`);
        return mapChannelItems(normalizeArray(data), channelId, _channelName).slice(0, _maxResults);
      } catch {}
    }

    if (_type === "playlist") {
      try {
        const { data } = await fetchInvidious(`/api/v1/channels/${channelId}/playlists`);
        return (normalizeArray(data) || []).map((item: any): YTVideo => ({
          id: item.playlistId || item.id || "",
          title: item.title || item.name || "",
          channel: _channelName || "",
          channelId,
          publishedAt: "",
          thumbnail: item.playlistThumbnail?.[0]?.url || item.thumbnail || "",
          description: `${item.videoCount || 0} video`,
          contentType: "playlist"
        })).slice(0, _maxResults);
      } catch {}
    }

    if (_type === "short") {
      try {
        const { data } = await fetchInvidious(`/api/v1/channels/${channelId}/shorts`);
        const items = normalizeArray(data);
        if (items.length > 0) {
          return mapChannelItems(items, channelId, _channelName).slice(0, _maxResults);
        }
      } catch {}
    }

    const { data } = await fetchInvidious(`/api/v1/channels/${channelId}/videos`);
    return mapChannelItems(normalizeArray(data), channelId, _channelName).slice(0, _maxResults);
  } catch {
    try {
      const { data } = await fetchInvidious(`/api/v1/channels/${channelId}`);
      const items = normalizeArray(data?.latestVideos || data);
      return mapChannelItems(items, channelId, _channelName).slice(0, _maxResults);
    } catch {
      return [];
    }
  }
}

/* ────────── VIDEO FORMATS (DOWNLOAD) ────────── */

export type VideoFormat = {
  url: string;
  quality: string;
  type: string;
  container: string;
  resolution?: string;
  fps?: number;
  bitrate?: number;
  audioBitrate?: number;
  contentLength?: string;
  isAdaptive: boolean;
  encoding: string;
};

export async function fetchVideoFormats(videoId: string): Promise<{ title: string; formats: VideoFormat[] }> {
  try {
    const data = await fetchPiped(`/streams/${videoId}`);
    const title = data.title || "video";
    const formats: VideoFormat[] = [];

    for (const f of data.videoStreams || []) {
      formats.push({
        url: f.url || "",
        quality: f.quality || f.qualityLabel || "",
        type: f.mimeType || f.codec || "",
        container: f.container || "mp4",
        resolution: f.resolution,
        fps: f.fps,
        contentLength: f.contentLength,
        isAdaptive: true,
        encoding: f.codec || f.encoding || "",
      });
    }

    for (const f of data.audioStreams || []) {
      formats.push({
        url: f.url || "",
        quality: f.quality || `${f.bitrate || 128}kbps`,
        type: f.mimeType || "audio/webm",
        container: f.container || "webm",
        audioBitrate: f.bitrate,
        contentLength: f.contentLength,
        isAdaptive: true,
        encoding: f.codec || f.encoding || "",
      });
    }

    for (const f of data.streams || []) {
      formats.push({
        url: f.url || "",
        quality: f.quality || f.qualityLabel || "",
        type: f.mimeType || "",
        container: f.container || "mp4",
        resolution: f.resolution,
        fps: f.fps,
        contentLength: f.contentLength,
        isAdaptive: false,
        encoding: f.codec || f.encoding || "",
      });
    }

    if (formats.length > 0) return { title, formats };
  } catch {}

  // Fallback to Invidious
  return fetchVideoFormatsInvidious(videoId);
}

async function fetchVideoFormatsInvidious(videoId: string): Promise<{ title: string; formats: VideoFormat[] }> {
  const { data } = await fetchInvidious(`/api/v1/videos/${videoId}`);
  const title = data.title || "video";
  const formats: VideoFormat[] = [];

  for (const f of data.formatStreams || []) {
    formats.push({
      url: f.url || "",
      quality: f.qualityLabel || f.quality || "",
      type: f.type || "",
      container: f.container || "unknown",
      resolution: f.resolution,
      fps: f.fps,
      bitrate: f.bitrate,
      contentLength: f.contentLength,
      isAdaptive: false,
      encoding: f.encoding || "",
    });
  }

  for (const f of data.adaptiveFormats || []) {
    formats.push({
      url: f.url || "",
      quality: f.qualityLabel || f.quality || "",
      type: f.type || "",
      container: f.container || "unknown",
      resolution: f.resolution,
      fps: f.fps,
      bitrate: f.bitrate,
      audioBitrate: f.audioBitrate,
      contentLength: f.contentLength,
      isAdaptive: true,
      encoding: f.encoding || "",
    });
  }

  if (formats.length > 0) return { title, formats };
  return { title, formats: [] };
}

/* ────────── INVIDIOUS HELPERS (fallback) ────────── */

const CORS_PROXIES = [
  "https://corsproxy.io/?",
  "https://api.allorigins.win/raw?url=",
];

function buildUrls(endpoint: string): string[] {
  const urls: string[] = [];
  const instances = shuffleArray(INVIDIOUS_INSTANCES);

  if (workingInvidious) {
    urls.push(`${workingInvidious}${endpoint}`);
    for (const proxy of CORS_PROXIES) {
      urls.push(`${proxy}${encodeURIComponent(`${workingInvidious}${endpoint}`)}`);
    }
  }

  for (const instance of instances) {
    if (instance === workingInvidious) continue;
    urls.push(`${instance}${endpoint}`);
    for (const proxy of CORS_PROXIES) {
      urls.push(`${proxy}${encodeURIComponent(`${instance}${endpoint}`)}`);
    }
  }

  return [...new Set(urls)];
}

async function fetchInvidious(endpoint: string) {
  const urls = buildUrls(endpoint);

  for (const url of urls) {
    const res = await tryFetch(url, 5000);
    if (!res) continue;

    let data: any;
    try {
      data = await res.json();
    } catch {
      continue;
    }
    const u = new URL(url);
    const isProxy = CORS_PROXIES.some(p => url.startsWith(p));
    if (isProxy) {
      const decoded = decodeURIComponent(url.replace(/^https?:\/\/[^\/]+\/[^?]+\?/, ""));
      const match = INVIDIOUS_INSTANCES.find(i => decoded.startsWith(i));
      if (match) workingInvidious = match;
    } else {
      workingInvidious = `${u.protocol}//${u.host}`;
    }
    return data;
  }
  throw new Error("Không thể kết nối đến máy chủ Invidious. Vui lòng thử lại.");
}

function normalizeArray(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (data?.videos && Array.isArray(data.videos)) return data.videos;
  if (data?.items && Array.isArray(data.items)) return data.items;
  if (data?.results && Array.isArray(data.results)) return data.results;
  return [];
}

function mapChannelItems(data: any[], channelId: string, channelName?: string): YTVideo[] {
  return (data || []).map((item: any) => ({
    id: item.videoId,
    title: item.title,
    channel: item.author || channelName || "",
    channelId: item.authorId || channelId,
    publishedAt: item.published ? new Date(item.published * 1000).toISOString() : "",
    thumbnail: item.videoThumbnails?.find((t: any) => t.quality === "high" || t.quality === "maxres")?.url || item.videoThumbnails?.[0]?.url || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
    description: item.description || ""
  }));
}

/* ────────── THUMBNAIL FALLBACKS ────────── */

export function getThumbnailFallbacks(videoId: string): string[] {
  return [
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
    `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
    `https://i.ytimg.com/vi/${videoId}/sddefault.jpg`,
    `https://i.ytimg.com/vi/${videoId}/default.jpg`,
  ];
}

/* ────────── RELATIVE TIME ────────── */

export function relativeTime(iso: string): string {
  try {
    const date = new Date(iso);
    const ms = Date.now() - date.getTime();
    const sec = ms / 1000;
    if (sec < 60) return "vừa xong";
    const min = sec / 60;
    if (min < 60) return `${Math.floor(min)}p`;
    const hr = min / 60;
    if (hr < 24) return `${Math.floor(hr)}h`;
    const day = hr / 24;
    if (day < 7) return `${Math.floor(day)} ngày`;
    return date.toLocaleDateString("vi-VN");
  } catch {
    return "gần đây";
  }
}
