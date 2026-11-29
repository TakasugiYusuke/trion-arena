export function duelSounds() {
  let context: AudioContext | undefined;
  return {
    unlock() {
      if (!window.AudioContext) return;
      context ??= new AudioContext();
      void context.resume().catch(()=>{});
    },
    play(kind: 'charge' | 'swing' | 'hit' | 'blast') {
      if (context?.state !== 'running') return;
      const tone = context.createOscillator(), gain = context.createGain();
      const now = context.currentTime;
      const [start,end,duration] = kind === 'charge' ? [180,780,0.7] as const :
        kind === 'swing' ? [1300,230,0.085] as const :
        kind === 'blast' ? [110,28,0.34] as const : [125,38,0.17] as const;
      tone.type = kind === 'blast' ? 'sawtooth' : kind === 'hit' ? 'sine' : 'triangle';
      tone.frequency.setValueAtTime(start,now);
      tone.frequency.exponentialRampToValueAtTime(end,now+duration);
      gain.gain.setValueAtTime(0.001,now);
      gain.gain.exponentialRampToValueAtTime(kind === 'blast' ? 0.28 : kind === 'hit' ? 0.32 : 0.09,now+0.01);
      gain.gain.exponentialRampToValueAtTime(0.001,now+duration);
      tone.connect(gain).connect(context.destination);
      tone.start(now);
      tone.stop(now+duration);
      tone.onended = () => { tone.disconnect(); gain.disconnect(); };
    },
    close() { void context?.close(); }
  };
}
