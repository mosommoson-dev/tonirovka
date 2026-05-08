import * as THREE from 'three';

const ARCHETYPES = [
  { kind: 'gopnik',   color: '#1a1d1a', accent: '#6a4a30', hat: '#0a0a0a' },     // adidas tracksuit
  { kind: 'gopnik',   color: '#272a2c', accent: '#444',    hat: '#222' },
  { kind: 'baryga',   color: '#5a3322', accent: '#222',    hat: null },
  { kind: 'babushka', color: '#3a2a3a', accent: '#dadada', hat: '#a02020' },
  { kind: 'mussor',   color: '#15233a', accent: '#1a1a1a', hat: '#15233a' },     // ДПС cop
];

export class NPCs {
  constructor(scene, spawns) {
    this.scene = scene;
    this.npcs = [];
    spawns.slice(0, 28).forEach((s, i) => {
      const a = ARCHETYPES[i % ARCHETYPES.length];
      const grp = this._buildNpc(a);
      grp.position.set(s.x, 0, s.z);
      grp.userData.archetype = a;
      grp.userData.baseAngle = Math.random() * Math.PI * 2;
      grp.userData.recording = false;
      grp.rotation.y = grp.userData.baseAngle;
      this.scene.add(grp);
      this.npcs.push(grp);
    });
  }

  _buildNpc(a) {
    const grp = new THREE.Group();
    // legs
    const legs = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.85, 6),
      new THREE.MeshStandardMaterial({ color: a.color, roughness: 0.85 }),
    );
    legs.position.y = 0.42;
    legs.castShadow = true;
    grp.add(legs);
    // adidas stripes (3 stripes on legs for gopnik)
    if (a.kind === 'gopnik') {
      for (let i = 0; i < 3; i++) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.04, 0.05),
          new THREE.MeshStandardMaterial({ color: '#dadada', roughness: 0.6 }),
        );
        stripe.position.set(0, 0.35 + i * 0.08, 0.21);
        grp.add(stripe);
      }
    }
    // torso
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.30, 0.7, 7),
      new THREE.MeshStandardMaterial({ color: a.accent, roughness: 0.85 }),
    );
    torso.position.y = 1.15;
    torso.castShadow = true;
    grp.add(torso);
    // head
    const skinColors = ['#d4a682', '#caa57e', '#c08a64'];
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshStandardMaterial({
        color: skinColors[Math.floor(Math.random() * 3)], roughness: 0.7,
      }),
    );
    head.position.y = 1.66;
    head.castShadow = true;
    grp.add(head);
    // hat
    if (a.hat) {
      const hat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.17, 0.17, 0.07, 8),
        new THREE.MeshStandardMaterial({ color: a.hat, roughness: 0.6 }),
      );
      hat.position.y = 1.80;
      grp.add(hat);
    }
    // mussor: police belt + radar
    if (a.kind === 'mussor') {
      const radar = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.10, 0.10),
        new THREE.MeshStandardMaterial({ color: '#0a0a0a', emissive: '#22ff44', emissiveIntensity: 0.5 }),
      );
      radar.position.set(0.28, 1.25, 0);
      grp.add(radar);
      const belt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.06, 8),
        new THREE.MeshStandardMaterial({ color: '#0a0a0a', roughness: 0.5 }),
      );
      belt.position.y = 0.9;
      grp.add(belt);
    }
    // baryga: holding a "товар" sack
    if (a.kind === 'baryga') {
      const sack = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.32, 0.32),
        new THREE.MeshStandardMaterial({ color: '#9a8a40', roughness: 0.95 }),
      );
      sack.position.set(0.30, 1.05, 0);
      grp.add(sack);
    }
    return grp;
  }

  // Called when player honks. NPCs within "radius" turn to face the player and "react".
  honkReact(playerPos, radius = 25) {
    for (const n of this.npcs) {
      const dx = playerPos.x - n.position.x;
      const dz = playerPos.z - n.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= radius) {
        const angle = Math.atan2(dx, dz);
        n.userData.targetAngle = angle;
        n.userData.recording = (Math.random() < 0.35);
        n.userData.reactTimer = 4.5;
      }
    }
  }

  update(dt) {
    for (const n of this.npcs) {
      const target = n.userData.targetAngle;
      if (target !== undefined) {
        // smooth turn
        let cur = n.rotation.y;
        let diff = (target - cur);
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        n.rotation.y += diff * Math.min(1, dt * 4);
        n.userData.reactTimer -= dt;
        if (n.userData.reactTimer <= 0) {
          n.userData.targetAngle = n.userData.baseAngle;
          n.userData.recording = false;
        }
      }
      // little idle bob
      n.position.y = 0 + Math.sin(performance.now() * 0.002 + n.userData.baseAngle) * 0.01;
    }
  }

  // Returns nearest mussor (cop) NPC within radius (for ДПС tint check)
  nearestMussor(playerPos, radius = 30) {
    let best = null, bestD = radius;
    for (const n of this.npcs) {
      if (n.userData.archetype.kind !== 'mussor') continue;
      const d = Math.hypot(playerPos.x - n.position.x, playerPos.z - n.position.z);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }
}
