import type { SceneEvent } from '~/lib/reveal/scene'

/** One soft tone per orbit completed. Created on a click, so browsers allow the audio. */
export function createTonePlayer() {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ac = new Ctx()
  const pitch: Record<SceneEvent['kind'], number[]> = {
    line: [523.25],
    earth: [392.0],
    body: [587.33],
    end: [392.0, 493.88, 587.33],
  }

  function play(kind: SceneEvent['kind']) {
    if (ac.state === 'suspended') void ac.resume()
    const now = ac.currentTime
    for (const f of pitch[kind]) {
      const osc = ac.createOscillator()
      const gain = ac.createGain()
      osc.type = 'sine'
      osc.frequency.value = f
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(kind === 'end' ? 0.035 : 0.05, now + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'end' ? 3 : 1.6))
      osc.connect(gain).connect(ac.destination)
      osc.start(now)
      osc.stop(now + 3.1)
    }
  }

  return { play, close: () => void ac.close() }
}
