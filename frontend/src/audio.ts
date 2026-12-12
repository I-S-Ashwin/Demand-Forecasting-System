let ctx: AudioContext, music: number;
export function tone(
  hz: number,
  length = 0.13,
  gain = 0.03,
  type: OscillatorType = "sine",
) {
  if (!ctx || ctx.state !== "running") return;
  const o = ctx.createOscillator(),
    v = ctx.createGain(),
    now = ctx.currentTime;
  o.type = type;
  o.frequency.value = hz;
  v.gain.setValueAtTime(0, now);
  v.gain.linearRampToValueAtTime(gain, now + 0.025);
  v.gain.exponentialRampToValueAtTime(0.0001, now + length);
  o.connect(v).connect(bed);
  o.start();
  o.stop(now + length + 0.05);
}
export function unlockVoice() {
  if (!ctx) {
    ctx = new AudioContext();
    bed = ctx.createGain();
    bed.connect(ctx.destination);
  }
  return ctx.resume();
}
export function sound(on: boolean) {
  clearInterval(music);
  if (!on) {
    ctx?.suspend();
    stopNarration();
    return;
  }
  unlockVoice();
  let i = 0;
  tone(523);
  music = window.setInterval(() => {
    const scale = [
      196, 293.66, 392, 440, 164.81, 246.94, 329.63, 392, 130.81, 196, 261.63,
      329.63, 146.83, 220, 293.66, 369.99,
    ];
    if (i % 4 === 0) tone(scale[i] / 2, 3, 0.038);
    tone(scale[i], 1.9, 0.018, "triangle");
    i = (i + 1) % 16;
  }, 530);
}

// One locally rendered narrator. The soundtrack follows the shot clock.
let bed: GainNode, voice: AudioBufferSourceNode | undefined;
const clips: Promise<AudioBuffer>[] = [];
let cue = -1,
  generation = 0;
function clip(index: number) {
  return (clips[index] ??= fetch("/voice-" + index + ".mp3")
    .then((response) => {
      if (!response.ok) throw Error("Narration unavailable");
      return response.arrayBuffer();
    })
    .then((bytes) => ctx.decodeAudioData(bytes)));
}
export function stopNarration() {
  generation++;
  cue = -1;
  if (voice) {
    voice.onended = null;
    voice.stop();
    voice.disconnect();
    voice = undefined;
  }
  if (bed) {
    bed.gain.cancelScheduledValues(ctx.currentTime);
    bed.gain.setTargetAtTime(1, ctx.currentTime, 0.25);
  }
}
export function narrate(
  index: number,
  elapsed: number,
  complete?: (ok: boolean) => void,
) {
  if (!ctx || cue === index) return;
  stopNarration();
  cue = index;
  const token = generation;
  const requested = ctx.currentTime;
  clip(index)
    .then((buffer) => {
      if (cue !== index || token !== generation) return;
      const delay = index >= 7 ? 0.12 : Math.max(0, 0.62 - elapsed);
      const offset =
        index >= 7
          ? 0
          : Math.max(0, elapsed + ctx.currentTime - requested - 0.62);
      if (offset > buffer.duration - 0.25) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      voice = source;
      const start = Math.max(ctx.currentTime, requested + delay);
      bed.gain.cancelScheduledValues(ctx.currentTime);
      bed.gain.setTargetAtTime(0.26, ctx.currentTime, 0.1);
      source.onended = () => {
        source.disconnect();
        if (voice === source) {
          complete?.(true);
          voice = undefined;
          bed.gain.setTargetAtTime(1, ctx.currentTime, 0.28);
        }
      };
      source.start(start, offset);
      if (index < 6) clip(index + 1).catch(() => {});
    })
    .catch(() => {
      delete clips[index];
      if (token === generation) complete?.(false);
      console.warn("Voice unavailable. Continuing with subtitles.");
    });
}
