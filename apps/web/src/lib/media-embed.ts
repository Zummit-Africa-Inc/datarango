/**
 * How a linked video, audio or slide deck is shown to learners: the platform
 * stored with the lesson picks the embed. Kept in step with the studio's
 * media-platforms helper, which validates the same links.
 */

const parse = (url: string): URL | null => {
  try {
    const u = new URL(url.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u : null;
  } catch {
    return null;
  }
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
      return id ? `https://player.vimeo.com/video/${id}` : null;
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

/** An embeddable address for a slide deck link (Google Slides, Canva, PDF). */
export const slidesEmbedUrl = (url: string): string | null => {
  const u = parse(url);
  if (!u) return null;
  if (u.hostname === "docs.google.com" && u.pathname.includes("/presentation/")) {
    const id = u.pathname.split("/d/")[1]?.split("/")[0];
    return id ? `https://docs.google.com/presentation/d/${id}/embed` : null;
  }
  if (u.hostname.endsWith("canva.com") && u.pathname.includes("/design/")) {
    return `${u.origin}${u.pathname.replace(/\/(edit|view)\/?$/, "")}/view?embed`;
  }
  return u.toString();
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
