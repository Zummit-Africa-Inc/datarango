/**
 * Where a video or audio lesson's media lives, and how a learner will see it.
 * Mirrors the server's MediaPlatforms: the platform is stored with the link,
 * so the player can be chosen without guessing, and the server refuses a link
 * whose host doesn't match the platform named.
 */

export type MediaKind = "video" | "audio";

export interface PlatformInfo {
  /** Its name and playback note are under courseBuilder.lesson.platforms. */
  id: string;
  /** Hosts a link must be on; empty means any (a direct file link). */
  hosts: string[];
  example?: string;
}

export const PLATFORMS: Record<MediaKind, PlatformInfo[]> = {
  video: [
    {
      id: "upload",
      hosts: [],
    },
    {
      id: "youtube",
      hosts: ["youtube.com", "youtu.be", "youtube-nocookie.com"],
      example: "https://www.youtube.com/watch?v=…",
    },
    {
      id: "vimeo",
      hosts: ["vimeo.com"],
      example: "https://vimeo.com/123456789",
    },
    {
      id: "loom",
      hosts: ["loom.com"],
      example: "https://www.loom.com/share/…",
    },
    {
      id: "wistia",
      hosts: ["wistia.com", "wistia.net", "wi.st"],
      example: "https://yourname.wistia.com/medias/…",
    },
    {
      id: "direct",
      hosts: [],
      example: "https://cdn.example.com/lesson.mp4",
    },
  ],
  audio: [
    {
      id: "upload",
      hosts: [],
    },
    {
      id: "soundcloud",
      hosts: ["soundcloud.com", "snd.sc"],
      example: "https://soundcloud.com/artist/track",
    },
    {
      id: "spotify",
      hosts: ["spotify.com"],
      example: "https://open.spotify.com/episode/…",
    },
    {
      id: "apple_podcasts",
      hosts: ["podcasts.apple.com"],
      example: "https://podcasts.apple.com/…?i=…",
    },
    {
      id: "direct",
      hosts: [],
      example: "https://cdn.example.com/episode.mp3",
    },
  ],
};

export const platformInfo = (kind: MediaKind, id: string | null | undefined) =>
  PLATFORMS[kind].find((p) => p.id === (id ?? "upload")) ?? PLATFORMS[kind][0]!;

const parse = (url: string): URL | null => {
  try {
    const u = new URL(url.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u : null;
  } catch {
    return null;
  }
};

const onHost = (u: URL, hosts: string[]) =>
  hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));

/** The platform a pasted link belongs to, or "direct" for any other web link; null if it isn't a link. */
export const detectPlatform = (kind: MediaKind, url: string): string | null => {
  const u = parse(url);
  if (!u) return null;
  const match = PLATFORMS[kind].find((p) => p.hosts.length > 0 && onHost(u, p.hosts));
  return match?.id ?? "direct";
};

/** Why a link doesn't fit the chosen platform, or null when it does. */
/** What's wrong with a media link: a key under courseBuilder.lesson.problems. */
export type LinkProblem = "notUrl" | "wrongHost";

export const linkProblem = (kind: MediaKind, platform: string, url: string): LinkProblem | null => {
  if (!url.trim()) return null;
  const u = parse(url);
  if (!u) return "notUrl";
  const info = platformInfo(kind, platform);
  if (info.hosts.length > 0 && !onHost(u, info.hosts)) {
    return "wrongHost";
  }
  return null;
};

const youtubeId = (u: URL) => {
  if (u.hostname.endsWith("youtu.be")) return u.pathname.slice(1).split("/")[0] || null;
  if (
    u.pathname.startsWith("/embed/") ||
    u.pathname.startsWith("/shorts/") ||
    u.pathname.startsWith("/live/")
  ) {
    return u.pathname.split("/")[2] || null;
  }
  return u.searchParams.get("v");
};

/**
 * The embeddable address for a link, so the editor can preview exactly what
 * learners will see. Null for uploads and direct files (those use a native
 * player) and for links that don't name a playable item.
 */
export const embedUrl = (platform: string, url: string): string | null => {
  const u = parse(url);
  if (!u) return null;
  switch (platform) {
    case "youtube": {
      const id = youtubeId(u);
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    case "vimeo": {
      const id = u.pathname.split("/").find((part) => /^\d+$/.test(part));
      // dnt: Vimeo's "do not track", so the player sets no tracking cookies.
      return id ? `https://player.vimeo.com/video/${id}?dnt=1` : null;
    }
    case "loom": {
      const id = u.pathname.split("/").pop();
      return id ? `https://www.loom.com/embed/${id}` : null;
    }
    case "wistia": {
      const id = u.pathname.split("/").pop();
      return id ? `https://fast.wistia.net/embed/iframe/${id}` : null;
    }
    case "soundcloud":
      return `https://w.soundcloud.com/player/?url=${encodeURIComponent(u.toString())}`;
    case "spotify":
      return u.hostname.startsWith("open.") && !u.pathname.startsWith("/embed")
        ? `https://open.spotify.com/embed${u.pathname}`
        : u.toString();
    case "apple_podcasts":
      return `https://embed.podcasts.apple.com${u.pathname}${u.search}`;
    default:
      return null;
  }
};

const OEMBED: Record<string, (url: string) => string> = {
  vimeo: (url) => `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(url)}`,
  loom: (url) => `https://www.loom.com/v1/oembed?url=${encodeURIComponent(url)}`,
  wistia: (url) => `https://fast.wistia.com/oembed?url=${encodeURIComponent(url)}`,
};

/** Reads a media file's length from its metadata in the browser. */
const measureFile = (kind: MediaKind, url: string) =>
  new Promise<number | null>((resolve) => {
    const el = document.createElement(kind);
    const done = (value: number | null) => {
      el.removeAttribute("src");
      resolve(value);
    };
    el.preload = "metadata";
    el.onloadedmetadata = () => done(Number.isFinite(el.duration) ? Math.round(el.duration) : null);
    el.onerror = () => done(null);
    setTimeout(() => done(null), 15000);
    el.src = url;
  });

type YT = {
  Player: new (
    el: HTMLElement,
    options: {
      videoId: string;
      events: {
        onReady: (e: { target: { getDuration(): number; destroy(): void } }) => void;
        onError: () => void;
      };
    },
  ) => unknown;
};

let youtubeApi: Promise<YT> | null = null;

const loadYouTube = () => {
  youtubeApi ??= new Promise<YT>((resolve) => {
    const w = window as unknown as { YT?: YT; onYouTubeIframeAPIReady?: () => void };
    if (w.YT?.Player) return resolve(w.YT);
    w.onYouTubeIframeAPIReady = () => resolve(w.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(script);
  });
  return youtubeApi;
};

/** A hidden YouTube player, asked for the duration once ready. */
const measureYouTube = async (id: string) => {
  const yt = await loadYouTube();
  return new Promise<number | null>((resolve) => {
    const host = document.createElement("div");
    host.style.cssText = "position:absolute;width:1px;height:1px;left:-9999px;top:0";
    const target = document.createElement("div");
    host.appendChild(target);
    document.body.appendChild(host);
    const finish = (value: number | null) => {
      host.remove();
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), 15000);
    new yt.Player(target, {
      videoId: id,
      events: {
        onReady: (e) => {
          clearTimeout(timer);
          const seconds = Math.round(e.target.getDuration());
          e.target.destroy();
          finish(seconds > 0 ? seconds : null);
        },
        onError: () => {
          clearTimeout(timer);
          finish(null);
        },
      },
    });
  });
};

/**
 * The length of linked media in seconds, measured rather than typed: from the
 * file's metadata, the YouTube player, or the platform's oEmbed answer. Null
 * when the platform doesn't say (SoundCloud, Spotify, Apple Podcasts), in
 * which case the editor asks for it.
 */
export const measureDuration = async (
  kind: MediaKind,
  platform: string,
  url: string,
): Promise<number | null> => {
  const u = parse(url);
  if (!u) return null;
  try {
    if (platform === "direct") return await measureFile(kind, u.toString());
    if (platform === "youtube") {
      const id = youtubeId(u);
      return id ? await measureYouTube(id) : null;
    }
    const oembed = OEMBED[platform];
    if (oembed) {
      const res = await fetch(oembed(u.toString()));
      if (!res.ok) return null;
      const body = (await res.json()) as { duration?: number };
      return typeof body.duration === "number" && body.duration > 0
        ? Math.round(body.duration)
        : null;
    }
  } catch {
    return null;
  }
  return null;
};

/** "1h 05m", "12m 30s", "45s". */
export const formatDuration = (seconds: number | null | undefined) => {
  if (!seconds || seconds <= 0) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return s > 0 ? `${m}m ${String(s).padStart(2, "0")}s` : `${m}m`;
  return `${s}s`;
};
