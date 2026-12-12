/* ============================================================
   محرك الأصوات — Web Audio API بدون أي ملفات صوت خارجية
   - AudioContext يتم resume() عند أول تفاعل من المستخدم
   - لا صوت إذا كان المستخدم لم يتفاعل بعد، أو التبويب مخفي، أو الكتم مفعّل
   - يدعم التحكم بمستوى الصوت (Volume) وحفظه في localStorage
   ============================================================ */

type ToneOpts = {
  freq: number
  dur?: number
  type?: OscillatorType
  gain?: number
  delay?: number
  slideTo?: number
}

const VOL_KEY = 'ayzr_sfx_volume'
let ctx: AudioContext | null = null
let interacted = false
let masterVolume = loadInitialVolume()

function loadInitialVolume(): number {
  if (typeof window === 'undefined') return 0.85
  try {
    const raw = window.localStorage.getItem(VOL_KEY)
    if (raw == null) return 0.85
    const n = Number(raw)
    return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.85
  } catch {
    return 0.85
  }
}

export function getVolume(): number {
  return masterVolume
}

export function setVolume(v: number): number {
  masterVolume = Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0.85))
  try {
    window.localStorage.setItem(VOL_KEY, String(masterVolume))
  } catch {
    /* ignore */
  }
  return masterVolume
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  if (!ctx) {
    try {
      ctx = new AC()
    } catch {
      return null
    }
  }
  return ctx
}

/** تسجيل أول تفاعل — يُستدعى مرة واحدة من App */
export function initAudioUnlock(): void {
  if (typeof window === 'undefined' || interacted) return
  const onFirst = () => {
    interacted = true
    try {
      void getCtx()?.resume()
    } catch {
      /* ignore */
    }
    window.removeEventListener('pointerdown', onFirst)
    window.removeEventListener('keydown', onFirst)
  }
  window.addEventListener('pointerdown', onFirst, { passive: true })
  window.addEventListener('keydown', onFirst)
}

export const hasInteracted = () => interacted

export function canPlay(muted: boolean): boolean {
  if (typeof document === 'undefined') return false
  return interacted && !muted && masterVolume > 0 && !document.hidden && !!getCtx()
}

function tone({ freq, dur = 0.18, type = 'sine', gain = 0.16, delay = 0, slideTo }: ToneOpts): void {
  const c = getCtx()
  if (!c) return
  if (c.state === 'suspended') {
    try {
      void c.resume()
    } catch {
      /* ignore */
    }
  }
  const scaledGain = Math.max(0.0005, gain * masterVolume)
  const t0 = c.currentTime + delay
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(scaledGain, t0 + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g)
  g.connect(c.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.05)
}

export type SoundName = 'tp1' | 'tp2' | 'tp3' | 'sl' | 'entry' | 'signal' | 'like' | 'take' | 'boost'

/** TP1 — نغمة صاعدة قصيرة (Coin/Chime) */
export function playTp1(): void {
  tone({ freq: 523.25, dur: 0.15, gain: 0.15 })
  tone({ freq: 783.99, dur: 0.24, gain: 0.16, delay: 0.11 })
}

/** TP2 — نغمة احتفالية ثلاثية */
export function playTp2(): void {
  tone({ freq: 523.25, dur: 0.16, gain: 0.15 })
  tone({ freq: 659.25, dur: 0.16, gain: 0.15, delay: 0.1 })
  tone({ freq: 783.99, dur: 0.19, gain: 0.16, delay: 0.2 })
  tone({ freq: 1046.5, dur: 0.32, gain: 0.12, delay: 0.32 })
}

/** TP3 — فانفير احتفالي أطول */
export function playTp3(): void {
  tone({ freq: 392, dur: 0.18, type: 'triangle', gain: 0.16 })
  tone({ freq: 523.25, dur: 0.18, type: 'triangle', gain: 0.16, delay: 0.12 })
  tone({ freq: 659.25, dur: 0.18, type: 'triangle', gain: 0.16, delay: 0.24 })
  tone({ freq: 783.99, dur: 0.24, type: 'triangle', gain: 0.17, delay: 0.36 })
  tone({ freq: 1046.5, dur: 0.56, type: 'sawtooth', gain: 0.08, delay: 0.5 })
  tone({ freq: 1318.5, dur: 0.48, type: 'sine', gain: 0.1, delay: 0.54 })
}

/** SL — نغمة تحذير منخفضة */
export function playSl(): void {
  tone({ freq: 220, dur: 0.28, type: 'sawtooth', gain: 0.11, slideTo: 185 })
  tone({ freq: 174.61, dur: 0.42, type: 'sawtooth', gain: 0.11, delay: 0.18, slideTo: 138 })
}

/** Entry — Ping قصير */
export function playEntry(): void {
  tone({ freq: 880, dur: 0.13, type: 'triangle', gain: 0.13, slideTo: 987.77 })
}

/** New Signal — إشعار خفيف */
export function playNewSignal(): void {
  tone({ freq: 659.25, dur: 0.13, gain: 0.11 })
  tone({ freq: 987.77, dur: 0.22, gain: 0.12, delay: 0.09 })
}

/** Like — نقرة قلب خفيفة صاعدة */
export function playLike(): void {
  tone({ freq: 587.33, dur: 0.08, type: 'sine', gain: 0.1, slideTo: 880 })
}

/** Take Signal — تأكيد مزدوج رقيق */
export function playTake(): void {
  tone({ freq: 523.25, dur: 0.09, type: 'triangle', gain: 0.11 })
  tone({ freq: 783.99, dur: 0.14, type: 'triangle', gain: 0.12, delay: 0.07 })
}

/** Boost — وميض صاعد سريع */
export function playBoost(): void {
  tone({ freq: 440, dur: 0.1, type: 'sine', gain: 0.11, slideTo: 659.25 })
  tone({ freq: 659.25, dur: 0.16, type: 'triangle', gain: 0.12, delay: 0.08, slideTo: 1046.5 })
}

/** نغمات كل حدث */
export function playSound(name: SoundName): void {
  switch (name) {
    case 'tp1':
      playTp1()
      break
    case 'tp2':
      playTp2()
      break
    case 'tp3':
      playTp3()
      break
    case 'sl':
      playSl()
      break
    case 'entry':
      playEntry()
      break
    case 'signal':
      playNewSignal()
      break
    case 'like':
      playLike()
      break
    case 'take':
      playTake()
      break
    case 'boost':
      playBoost()
      break
  }
}

/** اسم الصوت لكل نوع حدث هدف */
export function soundForTarget(idx: string | number | undefined): SoundName {
  if (idx === 'sl') return 'sl'
  if (idx === 'entry') return 'entry'
  if (idx === 1) return 'tp1'
  if (idx === 2) return 'tp2'
  return 'tp3'
}
