const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);
const WOKWI_HOSTS = new Set(['wokwi.com', 'www.wokwi.com']);

export function extractYouTubeVideoId(rawInput?: string | null): string | null {
  const input = (rawInput || '').trim();
  if (!input) return null;

  if (YOUTUBE_ID_REGEX.test(input)) {
    return input;
  }

  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) {
    return null;
  }

  let candidate: string | null = null;
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    candidate = parsed.pathname.split('/').filter(Boolean)[0] || null;
  } else if (parsed.pathname === '/watch') {
    candidate = parsed.searchParams.get('v');
  } else {
    const parts = parsed.pathname.split('/').filter(Boolean);
    if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
      candidate = parts[1];
    }
  }

  return candidate && YOUTUBE_ID_REGEX.test(candidate) ? candidate : null;
}

export function getYouTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;
}

export function getYouTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0&modestbranding=1&autoplay=1`;
}

export function isSafeWokwiUrl(rawInput?: string | null): boolean {
  const input = (rawInput || '').trim();
  if (!input) return false;
  try {
    const parsed = new URL(input);
    return parsed.protocol === 'https:' && WOKWI_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function isSafeHttpsUrl(rawInput?: string | null): boolean {
  const input = (rawInput || '').trim();
  if (!input) return false;
  try {
    const parsed = new URL(input);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}
