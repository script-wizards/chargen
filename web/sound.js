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
  rattle(dur) {
    if (!this.ready()) return
    const t = this.ctx.currentTime
    for (let at = 0; at < dur; at += 0.016 + Math.random() * 0.02) this.noise(t + at, { dur: 0.007, freq: 2400 + Math.random() * 3200, q: 2.2, gain: 0.012 + Math.random() * 0.03 })
  },
  // a strip-cut shredder: the motor's growl and the blades chewing paper
  shred(dur) {
    if (!this.ready()) return
    const t = this.ctx.currentTime
    this.noise(t, { freq: 160, type: 'lowpass', q: 0.9, gain: 0.5, attack: 0.03, hold: dur, dur: 0.12, into: this.wobble(t, t + dur + 0.2, 42, 0.5) })
    this.hum(t, { freqs: [[[0, dur + 0.2], 96]], gain: 0.012, attack: 0.03, hold: dur, dur: 0.1, type: 'sawtooth' })
    for (let at = 0.05; at < dur; at += 0.012 + Math.random() * 0.014) this.noise(t + at, { dur: 0.01, freq: 1400 + Math.random() * 2600, q: 1.2, gain: 0.02 + Math.random() * 0.05 })
  },
  // the shredder run backwards: the motor winds up in reverse while the scraps rattle back up into it, then the strips
  // close with a swell that cuts off sharp, the way a reversed sound does, under a soft rising shimmer
  unshred(rise, knit) {
    if (!this.ready()) return
    const t = this.ctx.currentTime
    const all = rise + knit
    const motor = this.ctx.createOscillator()
    motor.type = 'sawtooth'
    motor.frequency.setValueAtTime(70, t)
    motor.frequency.exponentialRampToValueAtTime(130, t + all)
    motor.connect(this.out(t, 0.01, 0.06, 0.06, all - 0.06))
    motor.start(t)
    motor.stop(t + all + 0.1)
    this.noise(t, { freq: 180, type: 'lowpass', q: 0.9, gain: 0.32, attack: 0.08, hold: all - 0.1, dur: 0.06, into: this.wobble(t, t + all + 0.1, 36, 0.5) })
    for (let at = 0.02; at < rise; at += 0.03 - (0.02 * at) / rise + Math.random() * 0.012)
      this.noise(t + at, { dur: 0.01, freq: 1600 + Math.random() * 2600, q: 1.2, gain: 0.015 + Math.random() * 0.04 })
    const swell = this.ctx.createGain()
    swell.gain.setValueAtTime(0.0001, t + rise)
    swell.gain.exponentialRampToValueAtTime(1, t + all)
    swell.gain.setValueAtTime(0.0001, t + all + 0.01)
    this.noise(t + rise, { freq: 3200, type: 'highpass', q: 0.5, gain: 0.05, hold: knit, dur: 0.02, into: swell })
    const glint = this.ctx.createOscillator()
    glint.frequency.setValueAtTime(660, t + rise)
    glint.frequency.exponentialRampToValueAtTime(1980, t + all)
    glint.connect(this.out(t + rise, 0.005, knit * 0.8, 0.12, knit * 0.2 - 0.02))
    glint.start(t + rise)
    glint.stop(t + all + 0.2)
    this.noise(t + all, { freq: 2600, q: 1.6, gain: 0.06, dur: 0.02 })
    this.noise(t + all, { freq: 220, type: 'lowpass', q: 0.7, gain: 0.07, dur: 0.03 })
  },
  // the whole wall drawn back into the machine: a vacuum whoosh climbing as it pulls, a motor spinning up under it,
  // the counter's drums ratcheting back to zero, and a relay that clunks shut when it is empty
  reset(dur) {
    if (!this.ready()) return
    const t = this.ctx.currentTime + 0.01
    const end = t + dur
    const src = this.ctx.createBufferSource()
    src.buffer = this.buf
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 1.1
    bp.frequency.setValueAtTime(260, t)
    bp.frequency.exponentialRampToValueAtTime(3400, end)
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.16, end - 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, end + 0.03)
    src.connect(bp).connect(g).connect(this.dest ?? this.ctx.destination)
    src.start(t, Math.random() * 0.3, dur + 0.1)
    const motor = this.ctx.createOscillator()
    motor.type = 'sawtooth'
    motor.frequency.setValueAtTime(55, t)
    motor.frequency.exponentialRampToValueAtTime(240, end)
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 900
    motor.connect(lp).connect(this.out(t, 0.03, dur * 0.7, 0.04, dur * 0.3 - 0.02))
    motor.start(t)
    motor.stop(end + 0.1)
    for (let k = 0, at = 0.12; at < dur - 0.04; k++, at += Math.max(0.022, 0.07 - k * 0.006)) this.tock(t + at, 0.8)
    this.noise(end, { freq: 120, type: 'lowpass', q: 0.8, gain: 0.95, dur: 0.08 })
    this.noise(end, { freq: 1900, q: 2.5, gain: 0.14, dur: 0.02 })
    this.noise(end + 0.035, { freq: 3200, q: 3, gain: 0.04, dur: 0.012 })
  },
  // a fax handshake from the other side: two answering tones and a warbling burst of carrier
  fax(dur) {
    if (!this.ready()) return
    const t = this.ctx.currentTime
    this.hum(t, { freqs: [[[0, 0.18], 1100]], gain: 0.02, attack: 0.01, hold: 0.16, dur: 0.03 })
    this.hum(t + 0.24, { freqs: [[[0, 0.22], 2100]], gain: 0.016, attack: 0.01, hold: 0.2, dur: 0.03 })
    this.noise(t + 0.5, { freq: 1800, q: 1.4, gain: 0.03, attack: 0.02, hold: Math.max(0.1, dur - 0.5), dur: 0.08, into: this.wobble(t + 0.5, t + dur + 0.2, 23, 0.6) })
  },
  pip(at = 0) {
    if (!this.ready()) return
    const t = this.ctx.currentTime + at
    this.noise(t, { dur: 0.01, freq: 1700, q: 4, gain: 0.08 })
    this.noise(t, { dur: 0.02, freq: 300, type: 'lowpass', q: 0.7, gain: 0.08 })
  },
  key() {
    if (!this.ready()) return
    this.tock(this.ctx.currentTime, 1.2)
  },
}
