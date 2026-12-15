export const sound = {
  on: (() => {
    try {
      return localStorage.getItem('chargen:sound') !== 'off'
    } catch {
      return true
    }
  })(),
  ctx: null,
  buf: null,
  ready() {
    if (!this.on) return false
    const act = navigator.userActivation
    if (!this.ctx && act && !act.hasBeenActive) return false
    this.ctx ??= new AudioContext()
    if (this.ctx.state !== 'running') {
      if (act && !act.isActive) return false
      this.ctx.resume()
    }
    if (!this.buf) {
      const len = this.ctx.sampleRate
      this.buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
      const d = this.buf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    }
    return true
  },
  out(at, gain, attack, dur, hold = 0) {
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.linearRampToValueAtTime(gain, at + attack)
    g.gain.setValueAtTime(gain, at + attack + hold)
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + dur)
    g.connect(this.dest ?? this.ctx.destination)
    return g
  },
  wobble(at, end, rate, depth) {
    const am = this.ctx.createGain()
    am.gain.value = 1 - depth
    const lfo = this.ctx.createOscillator()
    const d = this.ctx.createGain()
    lfo.frequency.value = rate
    d.gain.value = depth
    lfo.connect(d).connect(am.gain)
    lfo.start(at)
    lfo.stop(end)
    return am
  },
  noise(at, { dur, freq, q = 1, type = 'bandpass', gain, attack = 0.001, hold = 0, into = null }) {
    const src = this.ctx.createBufferSource()
    src.buffer = this.buf
    const f = this.ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    const env = this.out(at, gain, attack, dur, hold)
    if (into) into.connect(env)
    src.connect(f).connect(into ?? env)
    src.start(at, Math.random() * 0.4, attack + hold + dur + 0.02)
  },
  hum(at, { freqs, dur, gain, attack = 0.01, hold = 0, into = null, type = 'sine' }) {
    const env = this.out(at, gain, attack, dur, hold)
    if (into) into.connect(env)
    for (const [time, hz] of freqs) {
      const o = this.ctx.createOscillator()
      o.type = type
      o.frequency.value = hz
      o.connect(into ?? env)
      o.start(at + time[0])
      o.stop(at + time[1])
    }
  },
  tock(at, g = 1) {
    this.noise(at, { dur: 0.012, freq: 2600 + Math.random() * 600, q: 3, gain: 0.07 * g })
  },
  feed(lines, step) {
    if (!this.ready()) return
    const t = this.ctx.currentTime + 0.01
    const dur = lines * step
    const split = dur * 0.45
    this.noise(t, { freq: 4000, q: 0.5, gain: 0.006, attack: 0.02, hold: dur, dur: 0.04 })
    this.noise(t, { freq: 200, type: 'lowpass', q: 0.8, gain: 0.032, attack: 0.02, hold: dur, dur: 0.05 })
    this.hum(t, { freqs: [[[0, split], 800], [[split, dur + 0.1], 680]], gain: 0.004, attack: 0.02, hold: dur, dur: 0.05 })
    this.hum(t, { freqs: [[[0, split], 1600], [[split, dur + 0.1], 1360]], gain: 0.0012, attack: 0.02, hold: dur, dur: 0.05 })
    this.cut(t + dur + 0.03)
  },
  cut(at) {
    this.noise(at, { freq: 5000, q: 1.4, gain: 0.14, dur: 0.018 })
    this.noise(at, { freq: 200, type: 'lowpass', q: 0.7, gain: 0.25, dur: 0.02 })
    const g = at + 0.07
    const len = 0.3
    const am = this.wobble(g, g + len + 0.1, 17, 0.45)
    this.noise(g, { freq: 140, type: 'lowpass', q: 0.7, gain: 0.9, attack: 0.02, hold: len - 0.08, dur: 0.07, into: am })
    this.noise(g, { freq: 1300, q: 1.6, gain: 0.04, attack: 0.02, hold: len - 0.08, dur: 0.07, into: this.wobble(g, g + len + 0.1, 17, 0.45) })
    this.noise(g, { freq: 2200, type: 'highpass', q: 0.5, gain: 0.016, attack: 0.02, hold: len - 0.1, dur: 0.06 })
    this.hum(g + 0.03, { freqs: [[[0, 0.06], 520]], gain: 0.03, attack: 0.005, hold: 0.02, dur: 0.03 })
    this.noise(g + len - 0.05, { freq: 3000, type: 'highpass', q: 0.7, gain: 0.03, dur: 0.012 })
  },
  tear() {
    if (!this.ready()) return
    const t = this.ctx.currentTime
    for (let i = 0; i < 18; i++) this.noise(t + i * 0.008 + Math.random() * 0.004, { dur: 0.014, freq: 2200 + Math.random() * 2800, q: 0.8, gain: 0.04 + Math.random() * 0.07 })
    this.noise(t, { dur: 0.15, freq: 3000, q: 0.5, gain: 0.03, attack: 0.04 })
  },
  land() {
    if (!this.ready()) return
    this.noise(this.ctx.currentTime, { dur: 0.09, freq: 5200, type: 'highpass', q: 0.5, gain: 0.012, attack: 0.02 })
  },
  slide() {
    if (!this.ready()) return
    this.noise(this.ctx.currentTime, { dur: 0.22, freq: 1800, q: 0.6, gain: 0.04, attack: 0.08 })
  },
  key() {
    if (!this.ready()) return
    this.tock(this.ctx.currentTime, 1.2)
  },
}
