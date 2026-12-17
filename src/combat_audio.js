/* Original, short combat cues synthesized locally; no downloads or audio assets. */
(function (root) {
  'use strict';
  let context = null, master = null, noise = null, volume = () => 0;
  const voices = new Set(), lastPlayed = new Map();

  function sync() {
    const value = Math.max(0, Math.min(1, Number(volume()) || 0));
    if (master) master.gain.setValueAtTime(value * 0.35, context.currentTime);
    return value;
  }
  function unlock() {
    if (!sync()) return;
    try {
      if (!context) {
        const AudioContext = root.AudioContext || root.webkitAudioContext;
        if (!AudioContext) return;
        context = new AudioContext();
        master = context.createGain(); master.connect(context.destination);
        noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.2), context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        sync();
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch (_) { /* Audio must never interrupt combat. */ }
  }
  function init(readVolume) {
    volume = readVolume;
    root.document.addEventListener('pointerdown', unlock, true);
    root.document.addEventListener('keydown', unlock, true);
  }
  function cue(event) {
    if (event.type === 'footsteps') return 'footsteps';
    if (event.type === 'heartbeat') return 'heartbeat';
    if (event.type === 'damage' && event.amount > 0) return event.critical ? 'critical' : event.resisted ? 'block' : 'hit';
    if ((event.type === 'heal' || event.type === 'revive') && event.amount > 0) return 'heal';
    if (event.type === 'defend' || event.type === 'parry') return 'block';
    return null;
  }
  function play(event) {
    const kind = cue(event);
    if (!kind || !sync()) return;
    unlock();
    if (!context || context.state !== 'running') return;
    const now = context.currentTime;
    if (now - (lastPlayed.get(kind) ?? -Infinity) < 0.045) return;
    lastPlayed.set(kind, now);
    // Bound overlap even when the player rapidly advances multi-target attacks.
    if (voices.size >= 6) voices.values().next().value.stop();
    const voice = { sources: new Set(), stop() {
      for (const source of voice.sources) { try { source.stop(); } catch (_) {} }
      voices.delete(voice);
    } };
    voices.add(voice);
    function note(type, frequency, endFrequency, offset, duration, level) {
      const source = type === 'noise' ? context.createBufferSource() : context.createOscillator();
      const gain = context.createGain(), start = now + offset, end = start + duration;
      if (type === 'noise') source.buffer = noise;
      else {
        source.type = type;
        source.frequency.setValueAtTime(frequency, start);
        source.frequency.exponentialRampToValueAtTime(endFrequency, end);
      }
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(level, start + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      source.connect(gain); gain.connect(master);
      voice.sources.add(source);
      source.onended = () => {
        source.disconnect(); gain.disconnect(); voice.sources.delete(source);
        if (!voice.sources.size) voices.delete(voice);
      };
      source.start(start); source.stop(end);
    }
    try {
      if (kind === 'footsteps') {
        for(const [i,at] of [0,.46,.84].entries()){
          note('sine',117,41,at,.23,.21+i*.07);
          note('noise',0,0,at+.018,.11,.048+i*.02);
        }
      } else if (kind === 'heartbeat') {
        const level = .10 + .16 * event.danger;
        note('sine', 108, 48, 0, .15, level);
        note('sine', 92, 43, .18, .18, level * .72);
        // A short, higher pulse marks pursuit even after leaving the room.
        if(event.chase)note('sine', 156 + event.danger*46, 72, .09, .08, level*.38);
      } else if (kind === 'hit') {
        note('noise', 0, 0, 0, 0.09, 0.16);
        note('sine', 160, 55, 0, 0.12, 0.28);
      } else if (kind === 'critical') {
        note('noise', 0, 0, 0, 0.14, 0.2);
        note('triangle', 650, 110, 0, 0.2, 0.24);
        note('sine', 980, 440, 0.025, 0.16, 0.14);
      } else if (kind === 'block') {
        note('triangle', 440, 180, 0, 0.13, 0.22);
        note('square', 880, 440, 0, 0.07, 0.06);
      } else {
        [523.25, 659.25, 783.99].forEach((hz, i) => note('sine', hz, hz, i * 0.06, 0.2, 0.18));
      }
    } catch (_) { voice.stop(); }
  }
  root.CombatAudio = { init, play, sync };
})(typeof window !== 'undefined' ? window : globalThis);
