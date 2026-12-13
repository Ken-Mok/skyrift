// All audio is synthesized locally. The score uses the audio clock so that
// frame drops in the city don't change its tempo.
export const audio = (() => {
  let ctx, master, score, sfx, jet, wind, turbine, noise, pad
  let muted = false, scene = 'menu', flying = false, boosting = false
  let beat = 0, next = 0, timer, media
  let active = false, away = false, session = false, retrying = false
  const listeners = new Set()
  const ios = /iPhone|iPod|iPad/.test(navigator.userAgent) ||
    (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)
  const last = Object.create(null)
  const cooldown = { hover: .08, rapid: .065, shoot: .095, hurt: .2, hit: .115, blast: .18, crack: .10, collapse: .46, slam: .26, roar: 1.3, kill: .13, alert: .6 }
  const hz = midi => 440 * 2 ** ((midi - 69) / 12)

  function gain(destination, level = 1) {
    const g = ctx.createGain()
    g.gain.value = level
    g.connect(destination)
    return g
  }

  function echo(bus, destination, time, level, pan) {
    const delay = ctx.createDelay()
    delay.delayTime.value = time
    const damp = ctx.createBiquadFilter()
    damp.frequency.value = 2200
    const stereo = ctx.createStereoPanner?.() || ctx.createGain()
    if (stereo.pan) stereo.pan.value = pan
    bus.connect(delay).connect(damp).connect(stereo)
    stereo.connect(gain(destination, level))
    damp.connect(gain(delay, .27))
  }

  function available() {
    return !muted && !away && !document.hidden
  }

  function enabled() {
    return available() && ctx?.state === 'running'
  }

  function onChange(handler) {
    listeners.add(handler)
    handler(enabled())
    return () => listeners.delete(handler)
  }

  function playbackSession(enable) {
    if (session === enable) return
    try {
      const route = navigator.audioSession
      if (!route) return
      route.type = enable ? 'playback' : 'auto'
      session = enable && route.type === 'playback'
    } catch { session = false }
  }

  // Older iOS has no AudioSession API. An in-memory, silent media track
  // selects the media route while playing, even with the ringer muted.
  // Use one element and release the route on pause, mute or page exit.
  function legacyRoute(enable) {
    if (!ios || session || !enable || scene !== 'game') {
      media?.pause()
      return
    }
    if (!media) {
      const wav = new Uint8Array(44 + 8000)
      const header = new DataView(wav.buffer)
      const tag = (i, s) => wav.set([...s].map(c => c.charCodeAt(0)), i)
      tag(0, 'RIFF')
      header.setUint32(4, wav.length - 8, true)
      tag(8, 'WAVEfmt ')
      header.setUint32(16, 16, true)
      header.setUint16(20, 1, true)
      header.setUint16(22, 1, true)
      header.setUint32(24, 8000, true)
      header.setUint32(28, 8000, true)
      header.setUint16(32, 1, true)
      header.setUint16(34, 8, true)
      tag(36, 'data')
      header.setUint32(40, 8000, true)
      wav.fill(128, 44)
      media = new Audio('data:audio/wav;base64,' + btoa(String.fromCharCode(...wav)))
      media.loop = true
      media.setAttribute('playsinline', '')
    }
    if (media.paused) media.play()?.catch(() => {})
  }

  function output() {
    const running = enabled()
    if (running === active) return
    active = running
    if (running) {
      retrying = false
      master.gain.setTargetAtTime(.96, ctx.currentTime, .012)
      next = ctx.currentTime + .025
      schedule()
      timer = setInterval(schedule, 75)
    } else {
      clearInterval(timer)
      if (ctx.state !== 'closed') master.gain.setTargetAtTime(0, ctx.currentTime, .01)
    }
    legacyRoute(running)
    for (const handler of listeners) handler(running)
  }

  function build() {
    master = gain(ctx.destination, 0)
    const glue = ctx.createDynamicsCompressor()
    glue.threshold.value = -15
    glue.ratio.value = 5
    glue.knee.value = 8
    glue.attack.value = .003
    glue.release.value = .2
    glue.connect(master)
    // Push melodic and impact harmonics into the range of small speakers.
    const presence = ctx.createBiquadFilter()
    presence.type = 'peaking'
    presence.frequency.value = 830
    presence.Q.value = .45
    presence.gain.value = 3
    presence.connect(glue)
    score = gain(presence, scoreLevel())
    sfx = gain(presence, 1.08)
    echo(score, glue, .201, .26, -.82)
    echo(score, glue, .402, .21, .82)
    echo(sfx, glue, .093, .15, -.58)
    echo(sfx, glue, .142, .12, .58)

    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    const harmonics = Float32Array.from([0, 1, .39, .24, .095, .058, .025, .019, .013])
    pad = ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics)

    jet = gain(glue, 0)
    const air = ctx.createBufferSource()
    air.buffer = noise
    air.loop = true
    wind = ctx.createBiquadFilter()
    wind.frequency.value = 400
    air.connect(wind).connect(jet)
    air.start()
    turbine = ctx.createOscillator()
    turbine.type = 'triangle'
    turbine.frequency.value = 80
    turbine.connect(gain(jet, .105))
    turbine.start()
    mixEngines()

    beat = 0
    for (const key in last) delete last[key]
  }

  function stateChanged() {
    output()
    // iOS can interrupt the context for a call or an output device change
    // without hiding the page. Try once, then wait for a fresh user gesture.
    if (available() && !active && !retrying && ctx.state !== 'closed') {
      retrying = true
      start()
    }
  }

  function start() {
    if (!available()) return
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    playbackSession(true)
    const needsContext = !ctx || ctx.state === 'closed'
    if (needsContext) {
      if (ctx) {
        ctx.onstatechange = null
        output()
      }
      try {
        ctx = new Context()
        build()
      } catch {
        ctx?.close().catch(() => {})
        ctx = null
        playbackSession(false)
        return
      }
      ctx.onstatechange = stateChanged
    }
    if (needsContext || !enabled() || !active) {
      // Both calls must be synchronous in the original user gesture. A
      // suspended resume() may stay pending until a later touchend.
      const prime = ctx.createBufferSource()
      prime.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
      prime.connect(ctx.destination)
      prime.start()
      ctx.resume().then(output, output)
    }
    output()
    if (active && media?.paused) legacyRoute(true)
  }

  function refresh() {
    if (!ctx) return
    if (available()) {
      start()
    } else {
      output()
      if (ctx.state !== 'closed') ctx.suspend().catch(() => {})
      playbackSession(false)
    }
  }

  function mute(value) {
    muted = !!value
    if (muted) refresh()
    else start()
  }

  document.addEventListener('visibilitychange', refresh)
  window.addEventListener('pagehide', () => { away = true; refresh() })
  window.addEventListener('pageshow', () => { away = false; refresh() })
  window.addEventListener('focus', () => { if (ctx && !enabled()) refresh() })

  function scoreLevel() {
    return scene === 'game' ? .98 : scene === 'menu' ? 1.14 : .32
  }

  function mixEngines() {
    if (!ctx) return
    const t = ctx.currentTime
    const level = scene !== 'game' ? 0 : boosting ? .34 : flying ? .235 : 0
    jet.gain.setTargetAtTime(level, t, .12)
    wind.frequency.setTargetAtTime(boosting ? 1450 : 470, t, .23)
    turbine.frequency.setTargetAtTime(boosting ? 235 : 78, t, .34)
  }

  function engines(air, boost) {
    if (flying === air && boosting === boost) return
    flying = air
    boosting = boost
    mixEngines()
  }

  function mode(name) {
    if (scene === name) return
    scene = name
    mixEngines()
    if (!ctx) return
    beat = 0
    next = ctx.currentTime + .1
    score.gain.setTargetAtTime(scoreLevel(), ctx.currentTime, .24)
    legacyRoute(enabled())
  }

  function envelope(bus, t, length, volume, attack) {
    const node = gain(bus, 0)
    node.gain.setValueAtTime(0, t)
    node.gain.linearRampToValueAtTime(volume, t + attack)
    node.gain.exponentialRampToValueAtTime(.0001, t + length)
    return node
  }

  function tone(bus, t, type, start, end, length, volume, attack = .005) {
    const osc = ctx.createOscillator()
    if (type === pad) osc.setPeriodicWave(pad)
    else osc.type = type
    osc.frequency.setValueAtTime(start, t)
    if (end !== start) osc.frequency.exponentialRampToValueAtTime(end, t + length * .82)
    osc.connect(envelope(bus, t, length, volume, attack))
    osc.start(t)
    osc.stop(t + length)
  }

  function air(bus, t, start, end, length, volume, attack = .004, type = 'lowpass') {
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.setValueAtTime(start, t)
    filter.frequency.exponentialRampToValueAtTime(end, t + length)
    source.connect(filter).connect(envelope(bus, t, length, volume, attack))
    source.start(t, Math.random() * 1.7)
    source.stop(t + length)
  }

  // D minor, with two different resolutions on alternate phrases.
  const progression = [
    [38, 53, 57, 64], [34, 53, 57, 62], [41, 57, 60, 65], [36, 55, 62, 64],
    [38, 53, 57, 65], [34, 50, 57, 60], [31, 50, 58, 65], [33, 52, 55, 61],
  ]
  function schedule() {
    if (!enabled() || scene === 'pause') return
    if (next < ctx.currentTime) next = ctx.currentTime + .015
    const action = scene === 'game'
    const step = action ? 60 / 112 / 2 : 60 / 78 / 2
    while (next < ctx.currentTime + .24) {
      const t = next
      const bar = Math.floor(beat / 8) % 8
      const tick = beat % 8
      const chord = progression[bar]
      if (!tick) {
        // Gently detuned bowed synth bed.
        for (let i = 1; i <= 3; i++) {
          const f = hz(chord[i])
          tone(score, t, pad, f * .997, f * 1.003, step * 16, .042, step * 2.2)
          tone(score, t, 'sine', f * 1.004, f, step * 14, .027, step * 2.7)
        }
        const bass = hz(chord[0])
        tone(score, t, pad, bass, bass, step * 13, .115, .16)
        tone(score, t, 'triangle', bass * 4, bass * 4, step * 8, .047, .12)
        if (bar % 4 === 0) air(score, t, 6800, 210, 2.6, .069, .03, 'bandpass')
      }

      const note = [1, 2, 3, 2, 1, 3, 2, 3][tick]
      if (action || [1, 4, 6].includes(tick)) {
        const f = hz(chord[note] + (tick === 6 || tick === 1 ? 12 : 0))
        tone(score, t, 'triangle', f, f, action ? .45 : 1.6, tick % 2 ? .05 : .031, .016)
      }
      if (action) {
        if ([0, 2, 3, 5, 6].includes(tick)) {
          const f = hz(chord[0] + (tick === 3 ? 12 : 0))
          tone(score, t, pad, f * 1.12, f, .39, .115)
        }
        if (tick === 0 || tick === 3 || tick === 4 || (bar % 2 && tick === 7)) {
          tone(score, t, 'sine', 132, 39, .32, .32)
          air(score, t, 2400, 180, .084, .14)
        }
        if (tick === 2 || tick === 6) {
          tone(score, t, 'triangle', 235, 116, .19, .095)
          air(score, t, 2600, 670, .3, .19, .003, 'bandpass')
        }
        if (tick % 2) air(score, t, 7500, 4400, .109, .051, .002, 'highpass')
        if (bar % 4 === 3 && tick === 6) air(score, t, 320, 3900, step * 2.5, .143, step * 1.98, 'bandpass')
      }
      next += step
      beat++
    }
  }

  function play(name) {
    // A first tap can arrive just before resume resolves. Queue its short
    // confirmation tone, but never accumulate combat sounds while suspended.
    if (!ctx || !available() || ctx.state === 'closed' || (!enabled() && name !== 'click')) return
    const t = ctx.currentTime
    if (t - last[name] < (cooldown[name] || .09)) return
    last[name] = t
    const pitch = .965 + Math.random() * .07
    const sweep = (type, a, b, d, v, offset = 0) => tone(sfx, t + offset, type, a * pitch, b * pitch, d, v)
    const rumble = (duration, strength) => {
      sweep('sine', 147, 31, duration * .72, strength * .66)
      air(sfx, t, 1480, 95, duration, strength)
    }
    const notes = (keys, spacing, length, volume) => keys.forEach((key, i) => {
      const f = hz(key)
      tone(sfx, t + i * spacing, pad, f, f, length, volume, .014)
    })

    switch (name) {
      case 'hover':
        sweep('sine', 760, 890, .062, .037)
        break
      case 'click':
        notes([74, 81], .044, .17, .077)
        air(sfx, t, 4500, 800, .065, .11)
        break
      case 'rapid':
        sweep('triangle', 1290, 165, .131, .126)
        air(sfx, t, 4700, 550, .114, .18)
        break
      case 'shoot':
        sweep('triangle', 1030, 120, .26, .162)
        sweep('sine', 316, 65, .19, .25)
        air(sfx, t, 3250, 530, .158, .207)
        break
      case 'heavy':
        sweep('sawtooth', 390, 46, .37, .116)
        rumble(.72, .58)
        break
      case 'punch':
        air(sfx, t, 400, 2900, .23, .31, .08, 'bandpass')
        sweep('triangle', 215, 54, .19, .175, .06)
        break
      case 'hit':
        air(sfx, t, 6100, 420, .118, .22)
        sweep('triangle', 292, 97, .095, .153)
        break
      case 'smash':
      case 'land':
        rumble(name === 'smash' ? .8 : .42, .47)
        air(sfx, t + .03, 3500, 430, .245, .156)
        break
      case 'hurt':
        sweep('sawtooth', 127, 57, .18, .14)
        sweep('triangle', 235, 89, .29, .186)
        air(sfx, t, 3400, 185, .22, .25)
        break
      case 'crack':
        air(sfx, t, 4500, 620, .16, .27)
        sweep('triangle', 638, 135, .12, .21)
        sweep('sine', 2050, 1620, .17, .065, .025)
        break
      case 'collapse':
        // Splintering concrete, a downward grind, then falling glass.
        rumble(2.4, .71)
        air(sfx, t + .07, 680, 145, 2.45, .71, .29)
        sweep('triangle', 240, 62, 1.46, .25, .11)
        for (let i = 0; i < 6; i++) {
          const offset = .07 + i * .13 + Math.random() * .12
          const f = 1100 + Math.random() * 2200
          air(sfx, t + offset, 3500, 470, .57, .135, .021, 'bandpass')
          sweep('sine', f, f * .79, .39, .061, offset)
        }
        break
      case 'slam':
        rumble(.93, .66)
        sweep('triangle', 269, 85, .3, .24)
        air(sfx, t + .04, 2800, 310, .53, .28)
        air(sfx, t + .16, 1250, 134, .68, .36)
        break
      case 'blast':
        rumble(1.65, .71)
        air(sfx, t + .116, 550, 98, 1.72, .68, .095)
        air(sfx, t + .18, 3750, 530, .65, .14, .09, 'bandpass')
        break
      case 'switch':
        air(sfx, t, 450, 5100, .47, .24, .16, 'bandpass')
        notes([50, 57, 62, 69], .064, .44, .092)
        sweep('triangle', 510, 85, .2, .24, .23)
        break
      case 'break':
        rumble(.51, .38)
        for (let i = 0; i < 6; i++) {
          const f = 1600 + Math.random() * 2900
          sweep('sine', f, f * .74, .325, .046, Math.random() * .21)
        }
        break
      case 'takeoff':
        air(sfx, t, 310, 4100, .94, .39, .16)
        sweep('triangle', 101, 821, .68, .129)
        break
      case 'roar':
        air(sfx, t, 370, 127, 1.55, .51, .22, 'bandpass')
        tone(sfx, t, 'sawtooth', 117, 37, 1.32, .09, .18)
        tone(sfx, t, 'sawtooth', 122, 31, 1.38, .08, .25)
        break
      case 'alert': notes([81, 81], .163, .22, .093); break
      case 'kill': notes([69, 76], .066, .29, .076); break
      case 'wave': notes([50, 57, 62], .137, .87, .133); break
      case 'win': notes([50, 57, 62, 66, 69, 74], .137, 1.82, .14); break
      case 'lose': notes([57, 53, 52, 50, 38], .22, 2.32, .138); break
    }
  }

  return { start, mode, engines, play, mute, enabled, onChange }
})()
