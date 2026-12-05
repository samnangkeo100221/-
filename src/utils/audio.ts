let sharedAudioCtx: AudioContext | null = null;
const activeAudio = typeof window !== 'undefined' ? new Audio() : null;
const clientTtsCache = new Map<string, string>();
let soundEnabled = true;

export function setSoundEffectsEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

export function isSoundEffectsEnabled(): boolean {
  return soundEnabled;
}

export function playUiSound(type: 'click' | 'success' | 'error'): void {
  if (!soundEnabled || typeof window === 'undefined') return;
  try {
    if (!sharedAudioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    const now = sharedAudioCtx.currentTime;

    if (type === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.06);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (type === 'success') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      osc.frequency.setValueAtTime(783.99, now + 0.18);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.32);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.linearRampToValueAtTime(170, now + 0.16);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.16);
    }
  } catch {
    // Ignore audio context restrictions
  }
}

export function stopSpeech(): void {
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export function detectLang(text: string, hint?: string): string {
  if (/[\u1780-\u17FF]/.test(text)) return 'km-KH';
  if (hint && hint.toLowerCase().startsWith('km')) return 'km-KH';
  if (hint && hint.toLowerCase().startsWith('en')) return 'en-US';
  return /[a-zA-Z]/.test(text) ? 'en-US' : 'km-KH';
}

function stripLatexForSpeech(raw: string): string {
  return raw
    .replace(/\$\$/g, ' ')
    .replace(/\$/g, ' ')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1 លើ $2')
    .replace(/\\sqrt\{([^}]+)\}/g, 'ឫសការេនៃ $1')
    .replace(/\\begin\{cases\}|\\end\{cases\}|\\\\/g, ', ')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function speakText(
  rawText: string,
  langHint?: string,
  options?: { slow?: boolean }
): Promise<void> {
  const cleanText = stripLatexForSpeech(rawText);
  if (!cleanText || typeof window === 'undefined') return;

  stopSpeech();
  const lang = detectLang(cleanText, langHint);
  const isKhmer = lang.startsWith('km');
  const slow = Boolean(options?.slow);

  // For English, prefer instant native browser voice if available
  if (!isKhmer && 'speechSynthesis' in window) {
    const voices = window.speechSynthesis.getVoices();
    const enVoice = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (enVoice) {
      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.lang = lang;
      utter.voice = enVoice;
      utter.rate = slow ? 0.72 : 0.92;
      window.speechSynthesis.speak(utter);
      return;
    }
  }

  // Use server-side Gemini TTS for Khmer or fallback
  const cacheKey = `${lang}::${slow ? 'slow' : 'normal'}::${cleanText}`;
  const cached = clientTtsCache.get(cacheKey);
  if (cached && activeAudio) {
    activeAudio.src = cached;
    activeAudio.playbackRate = slow ? 0.85 : 1.0;
    await activeAudio.play().catch(() => {});
    return;
  }

  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleanText, lang, slow })
    });
    if (res.ok) {
      const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
      if (data.audioBase64 && activeAudio) {
        const dataUri = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
        clientTtsCache.set(cacheKey, dataUri);
        activeAudio.src = dataUri;
        activeAudio.playbackRate = slow ? 0.88 : 1.0;
        await activeAudio.play().catch(() => {});
        return;
      }
    }
  } catch {
    // Fallback to browser TTS below
  }

  if ('speechSynthesis' in window) {
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = lang;
    utter.rate = slow ? 0.72 : 0.9;
    window.speechSynthesis.speak(utter);
  }
}
