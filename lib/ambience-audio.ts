import type { Ambience } from "./ambiences";

interface Channel {
  audio: HTMLAudioElement;
  gain?: GainNode;
  target: number | null;
  stop?: number;
  pending?: boolean;
}

/** Each change starts at the current level, including reversals mid-fade. */
export function createMixer(onError: (label: string) => void) {
  const channels = new Map<string, Channel>();
  let context: AudioContext | undefined;

  function channelFor({ url, id }: Ambience): Channel {
    const audio = new Audio();
    audio.crossOrigin = "anonymous";
    audio.preload = "none";
    audio.loop = true;
    audio.src = url;
    const channel: Channel = { audio, target: null };
    try {
      context ??= new AudioContext();
      const gain = context.createGain();
      gain.gain.value = 0;
      gain.connect(context.destination);
      context.createMediaElementSource(audio).connect(gain);
      channel.gain = gain;
    } catch {
      // Native playback remains usable in browsers without Web Audio.
      audio.volume = 0;
    }
    channels.set(id, channel);
    return channel;
  }

  function set(sound: Ambience, target: number | null) {
    const channel = channels.get(sound.id) ?? (target === null ? null : channelFor(sound));
    if (!channel) return;
    const { audio, gain } = channel;
    if (target !== null) {
      if (context?.state === "suspended") void context.resume().catch(() => {});
      if (audio.paused && !channel.pending) {
        channel.pending = true;
        void audio.play().catch((error: DOMException) => {
          if (channel.target !== null && error.name !== "NotAllowedError" && error.name !== "AbortError") {
            onError(sound.label);
          }
        }).finally(() => { channel.pending = false; });
      }
    }
    if (channel.target === target) return;
    const fade = target === null || channel.target === null;
    channel.target = target;
    clearTimeout(channel.stop);
    const level = target ?? 0;
    if (gain && context) {
      // The audio clock keeps running even in throttled background tabs.
      const now = context.currentTime;
      const current = gain.gain.value;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(current, now);
      gain.gain.linearRampToValueAtTime(level, now + (fade ? 0.36 : 0.035));
      if (target === null) channel.stop = window.setTimeout(() => audio.pause(), 380);
    } else {
      const from = audio.volume;
      const start = performance.now();
      const tick = () => {
        const t = Math.min(1, (performance.now() - start) / (fade ? 360 : 35));
        audio.volume = from + (level - from) * t;
        if (t < 1) channel.stop = window.setTimeout(tick, 16);
        else if (target === null) audio.pause();
      };
      tick();
    }
  }

  function dispose() {
    for (const channel of channels.values()) {
      clearTimeout(channel.stop);
      channel.target = null;
      channel.audio.pause();
      channel.audio.removeAttribute("src");
      channel.audio.load();
      channel.gain?.disconnect();
    }
    channels.clear();
    void context?.close().catch(() => {});
  }

  return { set, dispose };
}
