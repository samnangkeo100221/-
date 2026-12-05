import type { VideoPlatform } from '../types';

export interface ParsedVideoEmbed {
  platform: VideoPlatform;
  embedUrl: string | null;
  aspect: '16:9' | '9:16';
  valid: boolean;
  externalUrl: string;
}

const ALLOWED_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'tiktok.com',
  'www.tiktok.com',
  'm.tiktok.com',
  'vm.tiktok.com',
  'vt.tiktok.com',
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'web.facebook.com',
  'fb.watch'
]);

export function detectVideoPlatform(url: string): VideoPlatform {
  const lower = url.toLowerCase();
  if (lower.includes('tiktok.com')) return 'tiktok';
  if (lower.includes('facebook.com') || lower.includes('fb.watch')) return 'facebook';
  return 'youtube';
}

export function parseVideoEmbed(rawUrl: string, preferredPlatform?: VideoPlatform): ParsedVideoEmbed {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { platform: preferredPlatform || 'youtube', embedUrl: null, aspect: '16:9', valid: false, externalUrl: '' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { platform: preferredPlatform || 'youtube', embedUrl: null, aspect: '16:9', valid: false, externalUrl: '' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { platform: preferredPlatform || 'youtube', embedUrl: null, aspect: '16:9', valid: false, externalUrl: '' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    return { platform: preferredPlatform || 'youtube', embedUrl: null, aspect: '16:9', valid: false, externalUrl: '' };
  }

  const platform = detectVideoPlatform(trimmed);

  if (platform === 'youtube') {
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.split('/embed/')[1]?.split('/')[0] || '';
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/shorts/')[1]?.split('/')[0] || '';
    } else {
      videoId = parsed.searchParams.get('v') || '';
    }

    const safeId = videoId.replace(/[^a-zA-Z0-9_-]/g, '');
    const isShort = parsed.pathname.startsWith('/shorts/');
    return {
      platform: 'youtube',
      embedUrl: safeId ? `https://www.youtube.com/embed/${safeId}?rel=0` : null,
      aspect: isShort ? '9:16' : '16:9',
      valid: Boolean(safeId),
      externalUrl: trimmed
    };
  }

  if (platform === 'tiktok') {
    const match = parsed.pathname.match(/\/video\/(\d+)/) || parsed.pathname.match(/\/v\/(\d+)/);
    const videoId = match?.[1] || '';
    return {
      platform: 'tiktok',
      embedUrl: videoId ? `https://www.tiktok.com/embed/v2/${videoId}` : null,
      aspect: '9:16',
      valid: true,
      externalUrl: trimmed
    };
  }

  // Facebook video / reel / watch
  const isReel = parsed.pathname.includes('/reel/');
  return {
    platform: 'facebook',
    embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(trimmed)}&show_text=false`,
    aspect: isReel ? '9:16' : '16:9',
    valid: true,
    externalUrl: trimmed
  };
}
