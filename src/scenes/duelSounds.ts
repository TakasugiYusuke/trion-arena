export function duelSounds() {
  let context: AudioContext | undefined;
  return {
    unlock() {
      if (!window.AudioContext) return;
      context ??= new AudioContext();
      void context.resume().catch(()=>{});
    },
    play(kind: 'charge' | 'swing' | 'hit' | 'blast' | 'iai' | 'senku' | 'shot' | 'rangedHit' | 'guardBreak' | 'bailout') {
      if (context?.state !== 'running') return;
      const tone = context.createOscillator(), gain = context.createGain();
      const now = context.currentTime;
      const [start,end,duration] = kind === 'charge' ? [180,780,0.7] as const :
        kind === 'swing' ? [1300,230,0.085] as const :
        kind === 'blast' ? [110,28,0.34] as const :
        kind === 'iai' ? [620,1650,0.24] as const :
        kind === 'senku' ? [2100,140,0.22] as const :
        kind === 'shot' ? [880,310,0.06] as const :
        kind === 'rangedHit' ? [420,170,0.06] as const :
        kind === 'guardBreak' ? [1800,110,0.32] as const :
        kind === 'bailout' ? [340,2200,0.65] as const : [125,38,0.17] as const;
      tone.type = kind === 'blast' || kind === 'senku' || kind === 'guardBreak' ? 'sawtooth' :
        kind === 'hit' || kind === 'iai' || kind === 'rangedHit' || kind === 'bailout' ? 'sine' : 'triangle';
      tone.frequency.setValueAtTime(start,now);
      tone.frequency.exponentialRampToValueAtTime(end,now+duration);
      gain.gain.setValueAtTime(0.001,now);
      const peak = kind === 'blast' || kind === 'senku' || kind === 'guardBreak' ? 0.28 :
        kind === 'hit' ? 0.32 : kind === 'bailout' ? 0.22 : kind === 'iai' ? 0.14 : kind === 'rangedHit' ? 0.18 : 0.09;
      gain.gain.exponentialRampToValueAtTime(peak,now+0.01);
      gain.gain.exponentialRampToValueAtTime(0.001,now+duration);
      tone.connect(gain).connect(context.destination);
      tone.start(now);
      tone.stop(now+duration);
      tone.onended = () => { tone.disconnect(); gain.disconnect(); };
    },
    close() { void context?.close(); }
  };
}
