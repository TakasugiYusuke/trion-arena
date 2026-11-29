import type { InputFrame, InputEdge } from '../types';

export function controls(active: () => boolean, signal: AbortSignal) {
  const held = new Set<string>();
  let edges: InputEdge[] = [];
  let dx = 0, dy = 0;
  const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft','AltLeft','KeyQ','KeyE','KeyR','KeyF','Digit1','Digit2','Digit3'];
  window.addEventListener('keydown', event => {
    if (!active() || !keys.includes(event.code)) return;
    event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Space') edges.push({action:'jump'});
    if (event.code === 'KeyR' || event.code === 'KeyF') {
      edges.push({action:'wheel',steps:event.code === 'KeyR' ? 1 : -1,allocation:false});
    }
    if (event.code === 'KeyQ') edges.push({action:'senku'});
    if (event.code === 'KeyE') edges.push({action:'grasshopper'});
    if (event.code === 'Digit1') edges.push({action:'selectMain',slot:0});
    if (event.code === 'Digit2') edges.push({action:'selectMain',slot:1});
    if (event.code === 'Digit3') edges.push({action:'selectMain',slot:2});
  }, { signal });
  for (const name of ['mousedown','mouseup'] as const) window.addEventListener(name, event => {
    if (active() && (event.button === 0 || event.button === 2)) edges.push({action:name === 'mousedown' ? 'press' : 'release',hand:event.button === 0 ? 'main' : 'sub'});
  },{signal});
  window.addEventListener('keyup', event => held.delete(event.code), { signal });
  window.addEventListener('mousemove', event => {
    if (active()) { dx += event.movementX; dy += event.movementY; }
  }, { signal });
  window.addEventListener('wheel', event => {
    if (!active()) return;
    event.preventDefault();
    if (event.deltaY) edges.push({action:'wheel',steps:-Math.sign(event.deltaY),allocation:held.has('AltLeft')});
  },{signal,passive:false});
  for (const name of ['contextmenu']) {
    window.addEventListener(name, event => { if (active()) event.preventDefault(); }, { signal, passive: false });
  }
  return {
    clear() { held.clear(); edges = []; dx = dy = 0; },
    read(): InputFrame {
      const frame: InputFrame = {
        moveX: Number(held.has('KeyD')) - Number(held.has('KeyA')),
        moveForward: Number(held.has('KeyW')) - Number(held.has('KeyS')),
        dash: held.has('ShiftLeft'), edges,
        lookDeltaX: dx, lookDeltaY: dy,
      };
      edges = []; dx = dy = 0;
      return frame;
    },
  };
}
