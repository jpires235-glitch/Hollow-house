type SoundName = 'select' | 'success' | 'warning' | 'cards' | 'attack';
type AudioPreferences = { music: number; effects: number };

const SETTINGS_KEY = 'hollow-house-audio';
const clampVolume = (value: number): number => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Original synthesized, locally generated ambience and effects; no remote assets or licenses. */
export class AudioManager {
  musicVolume = 0.24;
  effectsVolume = 0.7;
  private context: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private effectsBus: GainNode | null = null;
  private loopTimer = 0;
  private musicStarted = false;
  private lastPlayed = new Map<SoundName, number>();

  constructor() {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      if (saved) {
        const preferences = JSON.parse(saved) as Partial<AudioPreferences>;
        if (typeof preferences.music === 'number') this.musicVolume = clampVolume(preferences.music);
        if (typeof preferences.effects === 'number') this.effectsVolume = clampVolume(preferences.effects);
      }
    } catch { /* Audio settings are optional when browser storage is disabled. */ }
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.context) {
      const Context = window.AudioContext;
      if (!Context) return;
      this.context = new Context();
      this.musicBus = this.context.createGain();
      this.effectsBus = this.context.createGain();
      this.musicBus.gain.value = this.musicVolume;
      this.effectsBus.gain.value = this.effectsVolume;
      this.musicBus.connect(this.context.destination);
      this.effectsBus.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') void this.context.resume();
    if (!this.musicStarted) {
      this.musicStarted = true;
      this.queueMusic();
    }
  }

  setMusicVolume(value: number): void {
    this.musicVolume = clampVolume(value);
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(this.musicVolume, this.context!.currentTime, 0.04);
    this.persist();
  }

  setEffectsVolume(value: number): void {
    this.effectsVolume = clampVolume(value);
    if (this.effectsBus) this.effectsBus.gain.setTargetAtTime(this.effectsVolume, this.context!.currentTime, 0.04);
    this.persist();
  }

  play(name: SoundName): void {
    const context = this.context;
    const bus = this.effectsBus;
    if (!context || !bus || this.effectsVolume <= 0) return;
    const now = performance.now();
    if (now - (this.lastPlayed.get(name) ?? 0) < 180) return;
    this.lastPlayed.set(name, now);
    if (name === 'select') {
      this.noise(0.025, 1900, 0.035, context.currentTime, bus);
      this.tone(880, 0.1, 0.035, context.currentTime, bus, 'sine');
    } else if (name === 'success') {
      [523, 659, 784].forEach((frequency, index) => this.tone(frequency, 0.42, 0.09, context.currentTime + index * 0.105, bus, 'triangle'));
    } else if (name === 'warning') {
      this.tone(196, 0.34, 0.12, context.currentTime, bus, 'sine');
      this.tone(147, 0.45, 0.1, context.currentTime + 0.12, bus, 'triangle');
    } else if (name === 'attack') {
      this.noise(0.11, 520, 0.1, context.currentTime, bus);
      this.tone(125, 0.18, 0.09, context.currentTime, bus, 'triangle');
    } else {
      [0, 0.16, 0.34].forEach((offset, index) => {
        this.noise(0.13, 950 + index * 170, 0.08, context.currentTime + offset, bus);
        this.tone(index % 2 ? 520 : 740, 0.045, 0.018, context.currentTime + offset, bus, 'triangle');
      });
    }
  }

  destroy(): void {
    window.clearTimeout(this.loopTimer);
    if (this.context && this.context.state !== 'closed') void this.context.close();
    this.context = null;
  }

  private persist(): void {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ music: this.musicVolume, effects: this.effectsVolume })); }
    catch { /* Audio settings remain usable for this session if storage is disabled. */ }
  }

  private tone(frequency: number, duration: number, volume: number, start: number, bus: GainNode, type: OscillatorType): void {
    const context = this.context!;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + 0.018);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope).connect(bus);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  private noise(duration: number, cutoff: number, volume: number, start: number, bus: GainNode): void {
    const context = this.context!;
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < channel.length; i++) channel[i] = (Math.random() * 2 - 1) * (1 - i / channel.length);
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    source.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    envelope.gain.setValueAtTime(volume, start);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(envelope).connect(bus);
    source.start(start);
    source.stop(start + duration + 0.01);
  }

  private queueMusic(): void {
    const context = this.context;
    const bus = this.musicBus;
    if (!context || !bus) return;
    const beatSeconds = 60 / 78;
    const barSeconds = beatSeconds * 4;
    const start = context.currentTime + 0.06;
    const chords = [
      [48, 55, 60, 64, 67],
      [45, 52, 57, 60, 64],
      [41, 48, 53, 57, 60],
      [43, 50, 55, 59, 62],
    ];
    const arpeggio = [1, 3, 4, 2];
    chords.forEach((chord, bar) => {
      const barStart = start + bar * barSeconds;
      this.tone(hz(chord[0]), 1.45, 0.022, barStart, bus, 'sine');
      for (let beat = 0; beat < 4; beat++) {
        const noteAt = barStart + beat * beatSeconds;
        this.tone(hz(chord[arpeggio[beat]]), 0.56, 0.026, noteAt, bus, 'triangle');
        if (beat === 2) this.tone(hz(chord[2] + 12), 0.6, 0.012, noteAt + beatSeconds / 2, bus, 'sine');
      }
    });
    this.loopTimer = window.setTimeout(() => this.queueMusic(), barSeconds * chords.length * 1000);
  }
}
