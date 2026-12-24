const sounds = {
  bell: [[660, 0, 1.6], [990, 0.12, 1.4]],
  drops: [[880, 0, 0.35], [1175, 0.16, 0.35], [1568, 0.32, 0.5]],
  soft: [[392, 0, 1.5], [494, 0.15, 1.4], [587, 0.3, 1.3]]
}

export function play (name) {
  if (!sounds[name]) return
  const audio = new AudioContext()
  for (const [frequency, delay, length] of sounds[name]) {
    const tone = audio.createOscillator()
    const volume = audio.createGain()
    const start = audio.currentTime + delay
    tone.frequency.value = frequency
    volume.gain.setValueAtTime(0, start)
    volume.gain.linearRampToValueAtTime(0.16, start + 0.02)
    volume.gain.exponentialRampToValueAtTime(0.0001, start + length)
    tone.connect(volume).connect(audio.destination)
    tone.start(start)
    tone.stop(start + length)
  }
}
