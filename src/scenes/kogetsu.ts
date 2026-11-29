import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { swordTiming as s } from '../config/melee';

const smooth = (x: number) => x*x*(3-2*x);
function angles(age: number) {
  const sweepEnd = s.windup+s.sweep;
  const [from,to,t] = age < s.windup ? [s.rest,s.raised,age/s.windup] as const :
    age < s.contact ? [s.raised,s.contactPose,(age-s.windup)/(s.contact-s.windup)] as const :
    age < sweepEnd ? [s.contactPose,s.finish,(age-s.contact)/(sweepEnd-s.contact)] as const :
    [s.finish,s.rest,Math.min(1,(age-sweepEnd)/s.recovery)] as const;
  const f = smooth(t);
  return [THREE.MathUtils.lerp(from[0],to[0],f),THREE.MathUtils.lerp(from[1],to[1],f)] as const;
}

export function kogetsu(body: THREE.Group, suit: THREE.Material) {
  const shoulder = new THREE.Group();
  shoulder.position.set(0.29,1.32,0);
  body.add(shoulder);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.078,0.32),suit);
  arm.rotation.x = Math.PI/2;
  arm.position.set(0,-0.08,-0.18);
  shoulder.add(arm);
  const hand = new THREE.Group();
  hand.position.set(0,-0.12,-0.39);
  shoulder.add(hand);
  let disposed = false;
  const materials = new Set<THREE.Material>();
  new GLTFLoader().load(new URL('../../assets/kogetsu/kogetsu.glb',import.meta.url).href,({scene})=>{
    scene.traverse(node=>{
      if (!(node instanceof THREE.Mesh)) return;
      const surfaces: THREE.Material[] = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of surfaces) materials.add(material);
      if (disposed) node.geometry.dispose();
    });
    if (disposed) materials.forEach(m=>m.dispose());
    else hand.add(scene);
  });
  const geometry = new THREE.BufferGeometry();
  const vertices = new Float32Array((s.samples+1)*6);
  geometry.setAttribute('position',new THREE.BufferAttribute(vertices,3).setUsage(THREE.DynamicDrawUsage));
  const indices: number[] = [];
  for (let i=0;i<s.samples;i++) {
    const j=2*i;
    indices.push(j,j+1,j+2,j+2,j+1,j+3);
  }
  geometry.setIndex(indices);
  const glow = new THREE.MeshBasicMaterial({color:s.trailColor,side:THREE.DoubleSide,transparent:true,
    blending:THREE.AdditiveBlending,depthWrite:false});
  const ribbon = new THREE.Mesh(geometry,glow);
  ribbon.frustumCulled = false;
  body.add(ribbon);
  const rotation = new THREE.Euler(0,0,0,'YXZ'), point = new THREE.Vector3();
  function orient(age: number,pitch: number) {
    const [yaw,rise] = angles(age);
    return rotation.set(rise+pitch,yaw,0,'YXZ');
  }
  return {
    update(equipped: boolean,age: number,pitch: number) {
      shoulder.visible = equipped;
      shoulder.rotation.copy(orient(age,pitch));
      const end = s.windup+s.sweep;
      ribbon.visible = equipped && age>s.windup && age<end+s.trailFade;
      if (!ribbon.visible) return;
      const latest = Math.min(end,age);
      for (let i=0;i<=s.samples;i++) {
        orient(s.windup+(latest-s.windup)*i/s.samples,pitch);
        for (let edge=0;edge<2;edge++) {
          // Blade heel and point in the GLB's grip-local coordinates.
          point.set(edge ? -0.056 : 0,0,edge ? -1.065 : -0.15)
            .add(hand.position).applyEuler(rotation).add(shoulder.position).toArray(vertices,(2*i+edge)*3);
        }
      }
      geometry.attributes.position!.needsUpdate = true;
      glow.opacity = s.trailOpacity*(1-Math.max(0,age-end)/s.trailFade);
    },
    dispose() { disposed = true; materials.forEach(m=>m.dispose()); glow.dispose(); },
  };
}
