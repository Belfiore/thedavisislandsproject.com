// The sound of the storm replay, made in the browser from noise. No recording is played and no
// file is fetched: wind, rain, the bay against the seawall and distant thunder are filtered noise,
// and what shapes them is the same record that shapes the picture. It is atmosphere, not evidence.
//
// Nothing sounds until the reader asks for it. The context is made on that click, the master
// gain fades in and out, and the whole graph is suspended while the replay is still or unseen.

export type Weather = {
  /** Sustained wind for the island in knots, read off the best track's wind radii. */
  wind: number
  /** Rain from 0 to 1. */
  rain: number
  /** The bay at East Bay in feet above NAVD88. */
  level: number
  /** True in the aftermath: a quiet clear day. */
  calm: boolean
}

/** How loud each layer is and where its filters sit, for a state of the weather. Pure, so it can be checked. */
export function mixFor({ wind, rain, level, calm }: Weather) {
  const gale = Math.min(1, Math.max(0, (wind - 4) / 76))
  const hard = Math.min(1, Math.max(0, rain))
  // The bay is heard against the seawall: a lap at an ordinary tide, a wash as it nears the top of
  // the wall near 5 ft, and almost nothing when the wind has drawn it off the wall altogether.
  const against = Math.min(1, Math.max(0, (level + 2.2) / 3))
  const over = Math.min(1, Math.max(0, (level - 3.5) / 3.5))
  const quiet = calm ? 0.45 : 1
  return {
    rumble: quiet * (0.05 + 0.62 * Math.pow(gale, 1.3)),
    howl: quiet * (0.02 + 0.5 * Math.pow(gale, 1.6)),
    howlPitch: 210 + 620 * gale,
    howlSharpness: 0.9 + 5.5 * gale,
    hiss: quiet * 0.22 * Math.pow(gale, 2),
    /** How deep and how quick the gusts are. */
    gust: 0.12 + 0.5 * gale,
    gustEvery: 5.5 - 3.4 * gale,
    patter: 0.3 * Math.pow(hard, 0.8),
    downpour: 0.34 * Math.pow(Math.max(0, hard - 0.35) / 0.65, 1.4),
    wash: against * (0.07 + 0.42 * over) + 0.05 * against * gale,
    washRate: 0.16 + 0.12 * over + 0.08 * gale,
    washTone: 190 + 260 * over,
  }
}

/** A few seconds of noise that loops without a click: white, pink (Paul Kellet's filter) or brown. */
export function noise(
  kind: 'white' | 'pink' | 'brown',
  length: number,
  random: () => number = Math.random,
) {
  const data = new Float32Array(length)
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0,
    walk = 0,
    peak = 0
  for (let i = 0; i < length; i++) {
    const white = random() * 2 - 1
    if (kind === 'white') data[i] = white
    else if (kind === 'pink') {
      b0 = 0.99886 * b0 + white * 0.0555179
      b1 = 0.99332 * b1 + white * 0.0750759
      b2 = 0.969 * b2 + white * 0.153852
      b3 = 0.8665 * b3 + white * 0.3104856
      b4 = 0.55 * b4 + white * 0.5329522
      b5 = -0.7616 * b5 - white * 0.016898
      data[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362
      b6 = white * 0.115926
    } else {
      walk = (walk + 0.02 * white) / 1.02
      data[i] = walk
    }
  }
  // The end is eased into the beginning, so the loop has no seam.
  const fade = Math.min(4096, length >> 3)
  for (let i = 0; i < fade; i++) {
    const t = i / fade
    data[length - fade + i] = data[length - fade + i] * (1 - t) + data[i] * t
  }
  // Centred on zero and scaled to its loudest sample.
  let mean = 0
  for (let i = 0; i < length; i++) mean += data[i] / length
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs((data[i] -= mean)))
  for (let i = 0; i < length; i++) data[i] /= peak || 1
  return data
}

type Context = AudioContext
/** The whole soundscape. `available` is false where the browser has no Web Audio. */
export function stormAudio() {
  const Maker: typeof AudioContext | undefined =
    typeof window === 'undefined'
      ? undefined
      : (window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
  let context: Context | undefined
  let master: GainNode | undefined
  let on = false,
    heard = false,
    gustTimer = 0,
    resting = 0
  let weather: Weather = { wind: 6, rain: 0, level: 0.9, calm: false }
  const nodes: {
    rumble?: GainNode
    howl?: GainNode
    howlBand?: BiquadFilterNode
    hiss?: GainNode
    gust?: GainNode
    patter?: GainNode
    downpour?: GainNode
    wash?: GainNode
    washBand?: BiquadFilterNode
    surf?: OscillatorNode
    surfDepth?: GainNode
    thunder?: GainNode
    brown?: AudioBuffer
  } = {}

  function build() {
    if (context || !Maker) return
    const c = (context = new Maker())
    const rate = c.sampleRate
    const buffer = (kind: 'white' | 'pink' | 'brown', seconds: number) => {
      const b = c.createBuffer(1, Math.floor(rate * seconds), rate)
      b.copyToChannel(noise(kind, b.length), 0)
      return b
    }
    const loop = (b: AudioBuffer, speed = 1) => {
      const source = c.createBufferSource()
      source.buffer = b
      source.loop = true
      source.playbackRate.value = speed
      source.start(0, Math.random() * b.duration)
      return source
    }
    const filter = (type: BiquadFilterType, frequency: number, q = 0.7) => {
      const f = c.createBiquadFilter()
      f.type = type
      f.frequency.value = frequency
      f.Q.value = q
      return f
    }
    const gain = (value = 0) => {
      const g = c.createGain()
      g.gain.value = value
      return g
    }
    const [white, pink, brown] = [buffer('white', 3), buffer('pink', 5), buffer('brown', 6)]
    nodes.brown = brown
    // Everything meets at a gentle limiter, then the master gain the Sound button fades.
    const limiter = c.createDynamicsCompressor()
    limiter.threshold.value = -16
    limiter.knee.value = 12
    limiter.ratio.value = 5
    limiter.attack.value = 0.01
    limiter.release.value = 0.3
    master = gain(0)
    limiter.connect(master).connect(c.destination)

    // Wind: a low rumble, a howl whose pitch climbs with the wind, and a hiss at the top of a gale.
    // All three pass through one gain that the gusts push about.
    nodes.gust = gain(1)
    nodes.gust.connect(limiter)
    nodes.rumble = gain()
    loop(brown)
      .connect(filter('lowpass', 150, 0.5))
      .connect(nodes.rumble)
      .connect(nodes.gust)
    nodes.howl = gain()
    nodes.howlBand = filter('bandpass', 260, 1.2)
    loop(pink).connect(nodes.howlBand).connect(nodes.howl).connect(nodes.gust)
    nodes.hiss = gain()
    loop(pink, 1.31)
      .connect(filter('bandpass', 2400, 0.9))
      .connect(nodes.hiss)
      .connect(nodes.gust)

    // Rain: a thin patter high up, and under a hard band the broad roar of a downpour.
    nodes.patter = gain()
    loop(white)
      .connect(filter('highpass', 5200, 0.6))
      .connect(nodes.patter)
      .connect(limiter)
    nodes.downpour = gain()
    loop(pink, 0.87)
      .connect(filter('bandpass', 1500, 0.45))
      .connect(nodes.downpour)
      .connect(limiter)

    // The bay against the wall: low noise breathing at the pace of small waves.
    nodes.wash = gain()
    nodes.washBand = filter('lowpass', 220, 0.6)
    const breath = gain(0.6)
    nodes.surf = c.createOscillator()
    nodes.surf.frequency.value = 0.18
    nodes.surfDepth = gain(0.4)
    nodes.surf.connect(nodes.surfDepth).connect(breath.gain)
    nodes.surf.start()
    loop(brown, 1.17).connect(nodes.washBand).connect(breath).connect(nodes.wash).connect(limiter)

    nodes.thunder = gain(1)
    nodes.thunder.connect(limiter)
  }
  /** Eases every layer toward the state of the weather. */
  function tune(seconds = 0.6) {
    if (!context) return
    const now = context.currentTime
    const m = mixFor(weather)
    const to = (param: AudioParam | undefined, value: number, time = seconds) =>
      param?.setTargetAtTime(value, now, time)
    to(nodes.rumble?.gain, m.rumble)
    to(nodes.howl?.gain, m.howl)
    to(nodes.howlBand?.frequency, m.howlPitch, 1.2)
    to(nodes.howlBand?.Q, m.howlSharpness, 1.2)
    to(nodes.hiss?.gain, m.hiss)
    to(nodes.patter?.gain, m.patter)
    to(nodes.downpour?.gain, m.downpour)
    to(nodes.wash?.gain, m.wash)
    to(nodes.washBand?.frequency, m.washTone, 1.5)
    to(nodes.surf?.frequency, m.washRate, 2)
  }
  /** Gusts: the wind's gain swells and sags at uneven intervals, harder in a gale. */
  function gust() {
    if (!context || !nodes.gust || !heard) return
    const m = mixFor(weather)
    const now = context.currentTime
    const up = 1 + m.gust * (0.4 + Math.random() * 0.6)
    const down = 1 - m.gust * (0.3 + Math.random() * 0.5)
    const rise = 0.5 + Math.random() * 0.9
    nodes.gust.gain.cancelScheduledValues(now)
    nodes.gust.gain.setTargetAtTime(up, now, rise * 0.4)
    nodes.gust.gain.setTargetAtTime(down, now + rise, rise * 0.9)
    // The howl bends up a little in the gust.
    nodes.howlBand?.frequency.setTargetAtTime(m.howlPitch * (1 + 0.22 * m.gust), now, rise * 0.4)
    nodes.howlBand?.frequency.setTargetAtTime(m.howlPitch, now + rise, rise)
    gustTimer = window.setTimeout(gust, (m.gustEvery * (0.6 + Math.random() * 0.9) + rise) * 1000)
  }
  function fade(to: number, seconds: number) {
    if (!context || !master) return
    const now = context.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setValueAtTime(master.gain.value, now)
    master.gain.linearRampToValueAtTime(to, now + seconds)
  }
  /** Sounds when the reader has asked for sound and the replay is playing in view. */
  function settle() {
    const want = on && playing
    if (want === heard) return
    heard = want
    clearTimeout(resting)
    clearTimeout(gustTimer)
    if (want) {
      build()
      if (!context) return
      void context.resume()
      tune(0.05)
      fade(0.85, 1.4)
      gustTimer = window.setTimeout(gust, 1200)
    } else if (context) {
      fade(0, 0.6)
      // Once it has faded the graph is stopped altogether, so a still replay costs nothing.
      resting = window.setTimeout(() => void context?.suspend(), 750)
    }
  }
  let playing = false
  return {
    available: !!Maker,
    get on() {
      return on
    },
    /** True while sound is actually coming out. */
    get heard() {
      return heard
    },
    /** The reader's choice. Must be called from a click, which is what lets a browser make sound. */
    sound(wanted: boolean) {
      on = wanted && !!Maker
      settle()
      return on
    },
    /** Whether the replay is playing in view. Sound stops with it and comes back with it. */
    play(isPlaying: boolean) {
      playing = isPlaying
      settle()
    },
    /** The weather to sound like. Call a few times a second. */
    update(next: Weather) {
      weather = next
      if (heard) tune()
    },
    /** Thunder for a flash of sheet lightning: it arrives `delay` seconds after the light, and rolls away. */
    thunder(strength: number, delay: number) {
      if (!heard || !context || !nodes.thunder || !nodes.brown) return
      const c = context
      const at = c.currentTime + delay
      // A crack softened by distance, then two or three rolls, each lower and longer than the last.
      const rolls = 2 + Math.floor(Math.random() * 2)
      for (let i = 0; i <= rolls; i++) {
        const source = c.createBufferSource()
        source.buffer = nodes.brown
        source.playbackRate.value = 0.7 + Math.random() * 0.5
        const low = c.createBiquadFilter()
        low.type = 'lowpass'
        low.Q.value = 0.4
        const begin = at + i * (0.35 + Math.random() * 0.5)
        const long = 2.2 + i * 1.1 + Math.random()
        low.frequency.setValueAtTime(i ? 150 - i * 22 : 260, begin)
        low.frequency.exponentialRampToValueAtTime(48, begin + long)
        const body = c.createGain()
        const loud = strength * (i ? 0.7 / i : 0.9) * 1.6
        body.gain.setValueAtTime(0, begin)
        body.gain.linearRampToValueAtTime(loud, begin + (i ? 0.25 : 0.07))
        body.gain.exponentialRampToValueAtTime(0.0008, begin + long)
        source.connect(low).connect(body).connect(nodes.thunder)
        source.start(begin, Math.random() * 3)
        source.stop(begin + long + 0.1)
      }
    },
    dispose() {
      clearTimeout(resting)
      clearTimeout(gustTimer)
      on = heard = false
      void context?.close()
      context = undefined
    },
  }
}
export type StormAudio = ReturnType<typeof stormAudio>
