// Web Audio API Chiptune MML Engine (Square Lead, Triangle Bass, White Noise Percussion)

type WaveKind = 'square' | 'triangle' | 'noise';

interface MMLNote {
  freq: number; // 0 = rest, >0 = Hz (or noise rate for noise track)
  duration: number; // seconds
  volume: number; // 0..1
}

const NOTE_OFFSETS: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Parses a classic MML string into timed notes.
 * Supports: CDEFGAB, +/-/# (sharps/flats), R (rest), N (noise),
 * L (default length), O (octave), T (tempo), V (volume 0..15), < > (octave shift), . (dot).
 */
function parseMML(mml: string): MMLNote[] {
  const notes: MMLNote[] = [];
  const src = mml.toUpperCase().replace(/\s+/g, '');

  let i = 0;
  let tempo = 132;
  let defaultLen = 8;
  let octave = 4;
  let volume = 8;

  const readNumber = (): number | null => {
    let numStr = '';
    while (i < src.length && src[i] >= '0' && src[i] <= '9') {
      numStr += src[i++];
    }
    return numStr.length > 0 ? parseInt(numStr, 10) : null;
  };

  while (i < src.length) {
    const ch = src[i++];

    if (ch === 'T') {
      const n = readNumber();
      if (n && n > 20) tempo = n;
    } else if (ch === 'L') {
      const n = readNumber();
      if (n && n > 0) defaultLen = n;
    } else if (ch === 'O') {
      const n = readNumber();
      if (n !== null) octave = Math.max(1, Math.min(7, n));
    } else if (ch === 'V') {
      const n = readNumber();
      if (n !== null) volume = Math.max(0, Math.min(15, n));
    } else if (ch === '>') {
      octave = Math.min(7, octave + 1);
    } else if (ch === '<') {
      octave = Math.max(1, octave - 1);
    } else if (ch === 'R' || ch === 'N' || ch in NOTE_OFFSETS) {
      let accidental = 0;
      if (ch in NOTE_OFFSETS && i < src.length) {
        if (src[i] === '+' || src[i] === '#') {
          accidental = 1;
          i++;
        } else if (src[i] === '-') {
          accidental = -1;
          i++;
        }
      }

      const lenNum = readNumber() ?? defaultLen;
      let dotMult = 1;
      while (i < src.length && src[i] === '.') {
        dotMult += 0.5;
        i++;
      }

      const beatSec = 60 / tempo;
      const duration = (4 / lenNum) * beatSec * dotMult;

      let freq = 0;
      if (ch === 'N') {
        freq = 900;
      } else if (ch in NOTE_OFFSETS) {
        const midi = (octave + 1) * 12 + NOTE_OFFSETS[ch] + accidental;
        freq = midiToFreq(midi);
      }

      notes.push({
        freq,
        duration,
        volume: (volume / 15) * 0.14,
      });
    }
  }

  return notes;
}

// Chiptune tracks in MML notation
const TRACK_TITLE_LEAD =
  'T148 L8 O5 V9 ' +
  'E G A B >C4 <B A G E G4 R4 ' +
  'F A >C D C4 <B A B4 G4 R4 ' +
  'E G A B >C4 D E D4 C <B A4 ' +
  'G B >D <B >C4 <G4 E4 R2';

const TRACK_TITLE_BASS =
  'T148 L8 O3 V7 ' +
  'C G C G A E A E G D G D G D G D ' +
  'F C F C F C F C G D G D G D G B ' +
  'C G C G A E A E D A D A F C F C ' +
  'G D G D C G E G C4 R2';

const TRACK_PLAY_LEAD =
  'T124 L8 O4 V5 ' +
  'A R >C E D R C <B A R E R G R A R ' +
  'F R A >C <B R A G E R B R A4 R4 ' +
  'A R >C E G R F E D R F A G4 E4 ' +
  'F R E D E R C <B A4 R2.';

const TRACK_PLAY_BASS =
  'T124 L8 O3 V5 ' +
  'A E A E G D G D F C F C E B E B ' +
  'D A D A G D G D C G C G E B E B ' +
  'A E A E G D G D F C F C C G C G ' +
  'D A D A E B E B A4 R2.';

const TRACK_LEVELUP = 'T190 L16 O5 V11 C E G >C <G >C E4';
const TRACK_CLEAR = 'T160 L8 O5 V11 C E G >C4 <G >C D E2 R8 <G >C E G2.';
const TRACK_GAMEOVER = 'T116 L8 O4 V10 E4 D+4 D4 C+4 C4 <B A G2.';

class MMLEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private soundEnabled = true;
  private bgmEnabled = true;
  private activeBgm: 'none' | 'title' | 'play' = 'none';
  private loopTimers: number[] = [];
  private activeNodes = new Set<AudioNode>();

  public setPreferences(soundEnabled: boolean, bgmEnabled: boolean): void {
    this.soundEnabled = soundEnabled;
    this.bgmEnabled = bgmEnabled;
    if (!soundEnabled || !bgmEnabled) {
      this.stopBgmTimers();
    } else if (this.activeBgm !== 'none') {
      const target = this.activeBgm;
      this.activeBgm = 'none';
      this.startBgm(target);
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.soundEnabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const bufferSize = ctx.sampleRate * 0.25;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private scheduleNote(
    ctx: AudioContext,
    note: MMLNote,
    startTime: number,
    wave: WaveKind
  ): void {
    if (note.freq <= 0 || note.volume <= 0) return;

    const gain = ctx.createGain();
    const stopTime = startTime + Math.max(0.025, note.duration * 0.88);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(note.volume, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, stopTime);
    gain.connect(ctx.destination);

    if (wave === 'noise') {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      src.connect(gain);
      this.activeNodes.add(src);
      src.onended = () => this.activeNodes.delete(src);
      src.start(startTime);
      src.stop(stopTime + 0.01);
      return;
    }

    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(note.freq, startTime);
    osc.connect(gain);
    this.activeNodes.add(osc);
    osc.onended = () => this.activeNodes.delete(osc);
    osc.start(startTime);
    osc.stop(stopTime + 0.01);
  }

  private scheduleMMLSequence(
    mml: string,
    wave: WaveKind,
    loop: boolean,
    trackTag: 'title' | 'play' | 'sfx'
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes = parseMML(mml);
    if (notes.length === 0) return;

    const totalDuration = notes.reduce((acc, n) => acc + n.duration, 0);

    const playPass = () => {
      if (!this.soundEnabled) return;
      if (trackTag !== 'sfx' && (!this.bgmEnabled || this.activeBgm !== trackTag)) {
        return;
      }

      const now = ctx.currentTime + 0.04;
      let cursor = now;
      for (const note of notes) {
        this.scheduleNote(ctx, note, cursor, wave);
        cursor += note.duration;
      }

      if (loop) {
        const timerId = window.setTimeout(
          playPass,
          Math.max(100, (totalDuration - 0.06) * 1000)
        );
        this.loopTimers.push(timerId);
      }
    };

    playPass();
  }

  private stopBgmTimers(): void {
    for (const id of this.loopTimers) {
      window.clearTimeout(id);
    }
    this.loopTimers = [];
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
      } catch {
        // Already stopped
      }
    }
    this.activeNodes.clear();
  }

  public startBgm(track: 'title' | 'play'): void {
    if (this.activeBgm === track && this.loopTimers.length > 0) return;
    this.stopBgmTimers();
    this.activeBgm = track;

    if (!this.soundEnabled || !this.bgmEnabled) return;

    if (track === 'title') {
      this.scheduleMMLSequence(TRACK_TITLE_LEAD, 'square', true, 'title');
      this.scheduleMMLSequence(TRACK_TITLE_BASS, 'triangle', true, 'title');
    } else {
      this.scheduleMMLSequence(TRACK_PLAY_LEAD, 'square', true, 'play');
      this.scheduleMMLSequence(TRACK_PLAY_BASS, 'triangle', true, 'play');
    }
  }

  public stopBgm(): void {
    this.activeBgm = 'none';
    this.stopBgmTimers();
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && this.activeBgm !== 'none' && this.loopTimers.length === 0 && this.bgmEnabled) {
      const target = this.activeBgm;
      this.activeBgm = 'none';
      this.startBgm(target);
    }
  }

  // Instant chiptune SFX
  public playOpen(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playCascade(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [440, 554, 659, 880];
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.028;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.085);
    });
  }

  public playMark(level: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = level === 0 ? 280 : 380 + level * 52;
    osc.frequency.setValueAtTime(base, now);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playSlay(monsterLevel: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crisp noise sword-slash burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.09, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    noise.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.075);

    // Rising victory chime scaled to monster tier
    const root = 340 + monsterLevel * 45;
    [root, root * 1.25, root * 1.5].forEach((freq, idx) => {
      const t = now + 0.02 + idx * 0.032;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.065, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  public playDamage(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.16);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playLevelUp(): void {
    this.scheduleMMLSequence(TRACK_LEVELUP, 'square', false, 'sfx');
  }

  public playClear(): void {
    this.stopBgm();
    this.scheduleMMLSequence(TRACK_CLEAR, 'square', false, 'sfx');
  }

  public playGameOver(): void {
    this.stopBgm();
    this.scheduleMMLSequence(TRACK_GAMEOVER, 'square', false, 'sfx');
  }

  public playUiClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(660, now);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }
}

export const audioEngine = new MMLEngine();
