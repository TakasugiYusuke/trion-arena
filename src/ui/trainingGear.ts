import { AMMO, type Ammo } from '../types';
const names: Record<Ammo,string> = {asteroid:'アステロイド',hound:'ハウンド',meteora:'メテオラ'};
import type { Loadout, MainTrigger, SubTrigger } from '../types';

const sub: [string,SubTrigger|null][] = [['シールド',{kind:'shield'}],['グラスホッパー',{kind:'grasshopper'}],['空',null]];
export function trainingGear(parent: HTMLElement) {
  function slot<T>(key: string, options: [string,T][], initial: number) {
    const label = document.createElement('label');
    label.append(key+' ');
    const select = document.createElement('select');
    for (const [name] of options) select.add(new Option(name));
    select.selectedIndex = initial;
    label.append(select); parent.append(label);
    return () => options[select.selectedIndex]![1];
  }
  const weapons = {kogetsu:'弧月',scorpion:'スコーピオン',shooter:'シューター',rifle:'突撃銃',handgun:'拳銃'};
  function mainWeapon() {
    const row = document.createElement('div');
    const weapon = document.createElement('select'), ammo = document.createElement('select');
    for (const [id,name] of Object.entries(weapons)) weapon.add(new Option(name,id));
    for (const id of AMMO) ammo.add(new Option(names[id],id));
    const label = document.createElement('label'), ammoLabel = document.createElement('label');
    label.append('メイン装備 ',weapon);
    ammoLabel.append(' 弾種 ',ammo);
    ammo.setAttribute('aria-label','メイン装備の弾種');
    row.append(label,ammoLabel); parent.append(row);
    weapon.value = 'kogetsu';
    function showAmmo() { ammoLabel.hidden = !['shooter','rifle','handgun'].includes(weapon.value); }
    weapon.addEventListener('change',showAmmo);
    showAmmo();
    return (): MainTrigger|null => {
      const bullet = AMMO[ammo.selectedIndex]!;
      switch (weapon.value) {
        case 'kogetsu': case 'scorpion': return {kind:'blade',blade:weapon.value};
        case 'shooter': return {kind:'shooter',ammo:bullet};
        case 'rifle': case 'handgun': return {kind:'gunner',gun:weapon.value,ammo:bullet};
        default: return null;
      }
    };
  }
  const selectedMain = mainWeapon();
  const q = slot('Q',sub,0), e = slot('E',sub,1);
  return (): Loadout => ({ main:[selectedMain(),null,null,null],sub:[q(),e(),null,null] });
}
export function gearName(item: MainTrigger|SubTrigger|null) {
  if (!item) return '空';
  if (item.kind === 'blade') return item.blade === 'kogetsu' ? '弧月' : 'スコーピオン';
  if (item.kind === 'shooter') return 'シューター・'+names[item.ammo];
  if (item.kind === 'gunner') return (item.gun === 'rifle' ? '突撃銃・' : '拳銃・')+names[item.ammo];
  return {shield:'シールド',grasshopper:'グラスホッパー',shooter:'シューター',gunner:'突撃銃'}[item.kind];
}
