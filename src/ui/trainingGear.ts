import { AMMO, type Ammo, type EnemyKind, type Loadout, type MainTrigger, type SubTrigger } from '../types';
const names: Record<Ammo,string> = {asteroid:'アステロイド',hound:'ハウンド',meteora:'メテオラ'};

type WeaponKey = 'kogetsu' | 'scorpion' | 'shooter' | 'rifle' | 'handgun';
const weapons: Record<WeaponKey, string> = {
  kogetsu:'弧月', scorpion:'スコーピオン', shooter:'シューター', rifle:'突撃銃', handgun:'拳銃',
};

interface Preset { label: string; slots: readonly [WeaponKey, Ammo][] }
const presets: readonly Preset[] = [
  { label: '万能アタッカー', slots: [['kogetsu','asteroid'], ['shooter','hound'], ['scorpion','asteroid']] },
  { label: '遊真風・高機動', slots: [['scorpion','asteroid'], ['shooter','asteroid'], ['kogetsu','asteroid']] },
  { label: '射手＆銃手', slots: [['shooter','meteora'], ['rifle','asteroid'], ['handgun','hound']] },
];

export function trainingGear(parent: HTMLElement) {
  const oppRow = document.createElement('div');
  oppRow.style.cssText = 'display:flex;gap:.5rem;align-items:center;justify-content:center;width:100%';
  const oppSelect = document.createElement('select');
  oppSelect.add(new Option('模擬隊員AI（アタッカー型）', 'agent'));
  oppSelect.add(new Option('強化型モールモッド', 'marmod'));
  const oppLabel = document.createElement('label');
  oppLabel.append('対戦相手 ', oppSelect);
  oppRow.append(oppLabel);
  parent.append(oppRow);

  const presetBar = document.createElement('div');
  presetBar.style.cssText = 'display:flex;gap:.4rem;flex-wrap:wrap;justify-content:center;width:100%';
  parent.append(presetBar);

  function mainSlot(num: number, initialWeapon: WeaponKey, initialAmmo: Ammo) {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:.35rem;align-items:center';
    const weapon = document.createElement('select'), ammo = document.createElement('select');
    for (const [id,name] of Object.entries(weapons)) weapon.add(new Option(name,id));
    for (const id of AMMO) ammo.add(new Option(names[id],id));
    const label = document.createElement('label'), ammoLabel = document.createElement('label');
    label.append(`[${num}] `,weapon);
    ammoLabel.append(' ',ammo);
    ammo.setAttribute('aria-label',`枠${num}の弾種`);
    row.append(label,ammoLabel); parent.append(row);
    const showAmmo = () => { ammoLabel.hidden = !['shooter','rifle','handgun'].includes(weapon.value); };
    weapon.addEventListener('change',showAmmo);
    weapon.value = initialWeapon;
    ammo.value = initialAmmo;
    showAmmo();
    return {
      set(w: WeaponKey, a: Ammo) { weapon.value = w; ammo.value = a; showAmmo(); },
      read(): MainTrigger | null {
        const bullet = AMMO[ammo.selectedIndex]!;
        switch (weapon.value as WeaponKey) {
          case 'kogetsu': case 'scorpion': return {kind:'blade',blade:weapon.value as 'kogetsu'|'scorpion'};
          case 'shooter': return {kind:'shooter',ammo:bullet};
          case 'rifle': case 'handgun': return {kind:'gunner',gun:weapon.value as 'rifle'|'handgun',ammo:bullet};
          default: return null;
        }
      },
    };
  }

  const slots = [
    mainSlot(1, 'kogetsu', 'asteroid'),
    mainSlot(2, 'shooter', 'hound'),
    mainSlot(3, 'scorpion', 'asteroid'),
  ] as const;

  for (const preset of presets) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = preset.label;
    btn.style.cssText = 'padding:.3rem .75rem;font-size:.85rem;background:#2b475e;color:#e1f6ff;border:1px solid #5985a3';
    btn.addEventListener('click', () => {
      preset.slots.forEach(([w, a], i) => slots[i]?.set(w, a));
    });
    presetBar.append(btn);
  }

  const sub: readonly [SubTrigger, SubTrigger, null, null] = [{kind:'shield'},{kind:'grasshopper'},null,null];
  return (): { loadout: Loadout; species: EnemyKind } => ({
    loadout: { main:[slots[0].read(),slots[1].read(),slots[2].read(),null], sub },
    species: oppSelect.value as EnemyKind,
  });
}

export function gearName(item: MainTrigger|SubTrigger|null) {
  if (!item) return '空';
  if (item.kind === 'blade') return item.blade === 'kogetsu' ? '弧月' : 'スコーピオン';
  if (item.kind === 'shooter') return 'シューター・'+names[item.ammo];
  if (item.kind === 'gunner') return (item.gun === 'rifle' ? '突撃銃・' : '拳銃・')+names[item.ammo];
  return {shield:'シールド',grasshopper:'グラスホッパー'}[item.kind];
}
