let ctx: AudioContext | null = null

/**
 * A short "thwip" for the popup, synthesised rather than shipped as an asset:
 * a noise burst swept through a falling band-pass, plus a soft sine tail.
 * Kept under 300ms and well below full scale — this fires while you're working.
 */
export function playThwip(): void {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()

    const t = ctx.currentTime
    const out = ctx.createGain()
    out.gain.value = 0.18
    out.connect(ctx.destination)

    // --- web-shot: filtered noise ---
    const frames = Math.floor(ctx.sampleRate * 0.22)
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < frames; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 2
    }
    const noise = ctx.createBufferSource()
    noise.buffer = buffer

    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.Q.value = 6
    band.frequency.setValueAtTime(3200, t)
    band.frequency.exponentialRampToValueAtTime(700, t + 0.2)

    noise.connect(band).connect(out)
    noise.start(t)
    noise.stop(t + 0.22)

    // --- landing tone ---
    const osc = ctx.createOscillator()
    const oscGain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(660, t + 0.04)
    osc.frequency.exponentialRampToValueAtTime(330, t + 0.26)
    oscGain.gain.setValueAtTime(0.0001, t + 0.04)
    oscGain.gain.exponentialRampToValueAtTime(0.5, t + 0.07)
    oscGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
    osc.connect(oscGain).connect(out)
    osc.start(t + 0.04)
    osc.stop(t + 0.32)
  } catch {
    // Audio is a nicety; never let it break the reminder itself.
  }
}
