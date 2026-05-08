import * as THREE from 'three';
import {
  asphaltTexture, roadTexture, sidewalkTexture, panelkaTexture, neonSignTexture,
} from './textures.js';

// City layout: NxN block grid. Each block has a panelka or two + dvor.
// Roads run between blocks. A few special locations are seeded.

const BLOCKS = 6;
const BLOCK_SIZE = 80;        // metres
const ROAD_WIDTH = 14;
const SIDEWALK_W = 4;

export const SPECIAL_KIND = {
  GARAGE: 'garage',
  AUTOZVUK: 'autozvuk',
  SHINOMONTAZH: 'shinomontazh',
  RYNOK: 'rynok',
  KALYANNAYA: 'kalyannaya',
  AUTOMOYKA: 'automoyka',
};

export class City {
  constructor(scene) {
    this.scene = scene;
    this.specials = []; // { kind, x, z, radius }
    this.streetlights = []; // for spawning fog beams later
    this.npcSpawns = [];
    this._seed = 0xC0DE;
    this._build();
  }

  _rng() { this._seed = (this._seed * 9301 + 49297) % 233280; return this._seed / 233280; }

  _build() {
    this._buildGround();
    this._buildRoadsGrid();
    this._buildBlocks();
    this._buildOuterFenceLights();
  }

  _buildGround() {
    const half = BLOCKS * BLOCK_SIZE / 2 + 80;
    const g = new THREE.PlaneGeometry(half * 2, half * 2);
    const tex = asphaltTexture();
    tex.repeat.set(40, 40);
    const m = new THREE.MeshStandardMaterial({
      map: tex, color: '#1c1f25', roughness: 0.6, metalness: 0.2,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = -0.02;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this._addPuddles(half);
  }

  _addPuddles(half) {
    const tex = asphaltTexture();
    for (let i = 0; i < 60; i++) {
      const w = 3 + Math.random() * 8;
      const l = 3 + Math.random() * 12;
      const g = new THREE.PlaneGeometry(w, l);
      const m = new THREE.MeshStandardMaterial({
        color: '#202740', roughness: 0.05, metalness: 0.9,
        envMapIntensity: 0.8, map: tex, transparent: true, opacity: 0.85,
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(
        (Math.random() * 2 - 1) * (half - 8),
        0.001,
        (Math.random() * 2 - 1) * (half - 8),
      );
      mesh.rotation.z = Math.random() * Math.PI;
      this.scene.add(mesh);
    }
  }

  _buildRoadsGrid() {
    const half = BLOCKS * BLOCK_SIZE / 2;
    const tex = roadTexture();
    const matH = new THREE.MeshStandardMaterial({
      map: tex.clone(), color: '#1a1c22', roughness: 0.55, metalness: 0.25,
    });
    matH.map.rotation = Math.PI / 2;
    matH.map.center.set(0.5, 0.5);
    const matV = new THREE.MeshStandardMaterial({
      map: tex.clone(), color: '#1a1c22', roughness: 0.55, metalness: 0.25,
    });
    matV.map.repeat.set(1, BLOCK_SIZE / 16);

    for (let i = 0; i <= BLOCKS; i++) {
      const offset = -half + i * BLOCK_SIZE;
      // horizontal road
      const gh = new THREE.PlaneGeometry(BLOCKS * BLOCK_SIZE, ROAD_WIDTH);
      const mh = new THREE.Mesh(gh, matH.clone());
      mh.material.map.repeat.set(BLOCK_SIZE / 16, 1);
      mh.rotation.x = -Math.PI / 2;
      mh.position.set(0, 0.001, offset);
      mh.receiveShadow = true;
      this.scene.add(mh);
      // vertical road
      const gv = new THREE.PlaneGeometry(ROAD_WIDTH, BLOCKS * BLOCK_SIZE);
      const mv = new THREE.Mesh(gv, matV.clone());
      mv.rotation.x = -Math.PI / 2;
      mv.rotation.z = Math.PI / 2; // align dashes vertically
      mv.position.set(offset, 0.001, 0);
      mv.receiveShadow = true;
      this.scene.add(mv);
      // streetlights along this road every 28m
      this._addStreetlightsAlongRoad(offset, true);
      this._addStreetlightsAlongRoad(offset, false);
    }
  }

  _addStreetlightsAlongRoad(offset, horizontal) {
    const half = BLOCKS * BLOCK_SIZE / 2;
    for (let p = -half + 14; p <= half - 14; p += 28) {
      // two poles per road, one each side
      for (const side of [-1, 1]) {
        const x = horizontal ? p : offset + side * (ROAD_WIDTH / 2 + SIDEWALK_W * 0.5);
        const z = horizontal ? offset + side * (ROAD_WIDTH / 2 + SIDEWALK_W * 0.5) : p;
        this._streetlight(x, z, !horizontal);
      }
    }
  }

  _streetlight(x, z, faceX) {
    const grp = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.16, 7.5, 8),
      new THREE.MeshStandardMaterial({ color: '#22252e', roughness: 0.7, metalness: 0.6 }),
    );
    pole.position.y = 3.75;
    grp.add(pole);
    // arm
    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6),
      new THREE.MeshStandardMaterial({ color: '#22252e', roughness: 0.7, metalness: 0.6 }),
    );
    arm.rotation.z = Math.PI / 2;
    arm.position.set(faceX ? 0.8 : 0, 7.4, faceX ? 0 : 0.8);
    if (!faceX) arm.rotation.set(0, 0, Math.PI / 2);
    arm.rotation.y = faceX ? 0 : Math.PI / 2;
    grp.add(arm);
    // lamp head
    const lampMat = new THREE.MeshStandardMaterial({
      color: '#1a1a1a', emissive: '#ffb060', emissiveIntensity: 1.4,
    });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.3), lampMat);
    lamp.position.set(faceX ? 1.4 : 0, 7.3, faceX ? 0 : 1.4);
    grp.add(lamp);

    // glow billboard (additive)
    const glowMat = new THREE.SpriteMaterial({
      color: '#ffb060', transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.set(3, 3, 1);
    glow.position.copy(lamp.position);
    grp.add(glow);

    grp.position.set(x, 0, z);
    this.scene.add(grp);
    this.streetlights.push({ x, z, y: 7.3 });
  }

  _buildBlocks() {
    const half = BLOCKS * BLOCK_SIZE / 2;
    // mark special blocks (deterministic)
    const specials = [
      [1, 1, SPECIAL_KIND.GARAGE],
      [4, 1, SPECIAL_KIND.AUTOZVUK],
      [2, 4, SPECIAL_KIND.SHINOMONTAZH],
      [3, 3, SPECIAL_KIND.RYNOK],
      [0, 3, SPECIAL_KIND.KALYANNAYA],
      [5, 4, SPECIAL_KIND.AUTOMOYKA],
    ];
    const specialMap = new Map(specials.map(([i, j, k]) => [`${i},${j}`, k]));

    for (let i = 0; i < BLOCKS; i++) {
      for (let j = 0; j < BLOCKS; j++) {
        const cx = -half + i * BLOCK_SIZE + BLOCK_SIZE / 2;
        const cz = -half + j * BLOCK_SIZE + BLOCK_SIZE / 2;
        const inner = BLOCK_SIZE - ROAD_WIDTH;
        // sidewalk frame
        this._sidewalk(cx, cz, inner);
        const kind = specialMap.get(`${i},${j}`);
        if (kind) {
          this._buildSpecial(cx, cz, kind, inner);
        } else {
          this._buildPanelkaCluster(cx, cz, inner, i * 31 + j * 7);
        }
      }
    }
  }

  _sidewalk(cx, cz, inner) {
    const tex = sidewalkTexture();
    tex.repeat.set(inner / 4, SIDEWALK_W / 4);
    const mat = new THREE.MeshStandardMaterial({
      map: tex, color: '#3d3f44', roughness: 0.85,
    });
    // 4 strips
    const strips = [
      { w: inner, h: SIDEWALK_W, x: cx, z: cz - inner / 2 - SIDEWALK_W / 2 },
      { w: inner, h: SIDEWALK_W, x: cx, z: cz + inner / 2 + SIDEWALK_W / 2 },
      { w: SIDEWALK_W, h: inner + SIDEWALK_W * 2, x: cx - inner / 2 - SIDEWALK_W / 2, z: cz },
      { w: SIDEWALK_W, h: inner + SIDEWALK_W * 2, x: cx + inner / 2 + SIDEWALK_W / 2, z: cz },
    ];
    for (const s of strips) {
      const g = new THREE.PlaneGeometry(s.w, s.h);
      const m = mat.clone();
      m.map = tex.clone();
      m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
      m.map.repeat.set(s.w / 4, s.h / 4);
      const mesh = new THREE.Mesh(g, m);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(s.x, 0.005, s.z);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    }
  }

  _buildPanelkaCluster(cx, cz, inner, seed) {
    const count = 1 + (seed % 2);
    for (let k = 0; k < count; k++) {
      const floors = [5, 9, 9, 9, 12, 16][((seed >> 2) + k) % 6];
      const wide = ((seed + k) % 3 === 0);
      const w = wide ? 36 : 22;
      const d = 12;
      const offsetX = (count > 1) ? (k === 0 ? -inner / 4 : inner / 4) : 0;
      const offsetZ = ((seed + k * 13) % 7) - 3;
      this._panelka(cx + offsetX, cz + offsetZ, w, d, floors, seed + k, wide);
    }
    // simple dvor: a couple of trees + bench area + parked car?
    this._dvor(cx, cz, seed);
  }

  _panelka(x, z, w, d, floors, seed, wide) {
    const h = floors * 2.85 + 1.6;
    const tex = panelkaTexture(seed, floors, wide);
    const matFront = new THREE.MeshStandardMaterial({
      map: tex, roughness: 0.85, color: '#ffffff',
    });
    // roof flat slab
    const matRoof = new THREE.MeshStandardMaterial({ color: '#2a2a30', roughness: 0.9 });
    // sides (no windows — just panel color)
    const matSide = new THREE.MeshStandardMaterial({ color: '#a89a7e', roughness: 0.95 });
    const mats = [matSide, matSide, matRoof, matRoof, matFront, matFront];
    const g = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(g, mats);
    mesh.position.set(x, h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    // rooftop antennas
    const ant = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 4, 5),
      new THREE.MeshStandardMaterial({ color: '#777', metalness: 0.7, roughness: 0.4 }),
    );
    ant.position.set(x + (Math.random() - 0.5) * w * 0.4, h + 2, z + (Math.random() - 0.5) * d * 0.4);
    this.scene.add(ant);

    // tiny "балконы" emissive lit ones
    const balconyCols = 4 + (seed % 4);
    for (let col = 0; col < balconyCols; col++) {
      const fy = 1.6 + (seed % floors) * 2.85;
      if (Math.random() < 0.4) {
        const balcMat = new THREE.MeshStandardMaterial({ color: '#403832', roughness: 0.8 });
        const balc = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.4, 0.6), balcMat);
        balc.position.set(x - w / 2 + 1.5 + col * (w - 3) / balconyCols, fy + 1, z + d / 2 + 0.35);
        this.scene.add(balc);
      }
    }
  }

  _dvor(cx, cz, seed) {
    // playground
    if (seed % 4 === 0) {
      const swing = new THREE.Mesh(
        new THREE.BoxGeometry(2, 0.2, 0.4),
        new THREE.MeshStandardMaterial({ color: '#6b3a18', roughness: 0.9 }),
      );
      swing.position.set(cx + 6, 0.6, cz + 6);
      this.scene.add(swing);
    }
    // few trees
    for (let i = 0; i < 4; i++) {
      const tx = cx + (Math.random() * 2 - 1) * 18;
      const tz = cz + (Math.random() * 2 - 1) * 18;
      this._tree(tx, tz);
    }
    // npc spawn nearby
    this.npcSpawns.push({ x: cx + 4, z: cz + 4 });
  }

  _tree(x, z) {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 2.2, 6),
      new THREE.MeshStandardMaterial({ color: '#3a2814', roughness: 0.9 }),
    );
    trunk.position.set(x, 1.1, z);
    this.scene.add(trunk);
    const crownColor = ['#1f3320', '#243b25', '#2a4a2a'][Math.floor(Math.random() * 3)];
    const crown = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.6 + Math.random() * 0.8, 0),
      new THREE.MeshStandardMaterial({ color: crownColor, roughness: 0.95, flatShading: true }),
    );
    crown.position.set(x, 3.2, z);
    crown.castShadow = true;
    this.scene.add(crown);
  }

  _buildSpecial(cx, cz, kind, inner) {
    const sizes = {
      [SPECIAL_KIND.GARAGE]: { w: 28, d: 20, h: 8, color: '#3a3325', sign: 'ГАРАЖ', signColor: '#ffe04a' },
      [SPECIAL_KIND.AUTOZVUK]: { w: 22, d: 16, h: 6, color: '#1a1f30', sign: 'АВТОЗВУК', signColor: '#ff2da0' },
      [SPECIAL_KIND.SHINOMONTAZH]: { w: 26, d: 14, h: 5, color: '#2a2520', sign: 'У АШОТА 24/7', signColor: '#ffe04a' },
      [SPECIAL_KIND.RYNOK]: { w: 36, d: 30, h: 6, color: '#3a2218', sign: 'РЫНОК', signColor: '#ff5050' },
      [SPECIAL_KIND.KALYANNAYA]: { w: 18, d: 18, h: 5, color: '#2a1a3a', sign: 'КАЛЬЯН', signColor: '#a64dff' },
      [SPECIAL_KIND.AUTOMOYKA]: { w: 24, d: 16, h: 5, color: '#0d3060', sign: 'АВТОМОЙКА', signColor: '#00f0ff' },
    };
    const s = sizes[kind];
    const mat = new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.9 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), mat);
    box.position.set(cx, s.h / 2, cz);
    box.castShadow = true;
    box.receiveShadow = true;
    this.scene.add(box);

    // neon sign on front face
    const signTex = neonSignTexture(s.sign, s.signColor);
    const signMat = new THREE.MeshBasicMaterial({
      map: signTex, transparent: true, toneMapped: false,
    });
    const signGeom = new THREE.PlaneGeometry(s.w * 0.7, s.h * 0.35);
    const sign = new THREE.Mesh(signGeom, signMat);
    sign.position.set(cx, s.h * 0.55, cz - s.d / 2 - 0.06);
    sign.rotation.y = Math.PI;
    this.scene.add(sign);

    // small accent point light by sign
    const accent = new THREE.PointLight(s.signColor, 0.6, 30, 2);
    accent.position.set(cx, s.h * 0.6, cz - s.d / 2 - 1);
    this.scene.add(accent);

    this.specials.push({ kind, x: cx, z: cz, radius: Math.max(s.w, s.d) / 2 + 4 });

    // garage = drive-up parking pad
    if (kind === SPECIAL_KIND.GARAGE) {
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 6),
        new THREE.MeshStandardMaterial({
          color: '#1a1a22', roughness: 0.4, metalness: 0.3,
          emissive: '#ffe04a', emissiveIntensity: 0.05,
        }),
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(cx, 0.01, cz + s.d / 2 + 6);
      this.scene.add(pad);
    }
  }

  _buildOuterFenceLights() {
    // Skyline: distant emissive boxes way past edge
    const half = BLOCKS * BLOCK_SIZE / 2 + 200;
    for (let i = 0; i < 22; i++) {
      const angle = (i / 22) * Math.PI * 2;
      const r = half + Math.random() * 80;
      const h = 30 + Math.random() * 100;
      const w = 12 + Math.random() * 26;
      const c = Math.random() < 0.5 ? '#ffb060' : '#a64dff';
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, w),
        new THREE.MeshStandardMaterial({
          color: '#13141a', roughness: 0.95,
          emissive: c, emissiveIntensity: 0.15,
        }),
      );
      box.position.set(Math.cos(angle) * r, h / 2, Math.sin(angle) * r);
      this.scene.add(box);
    }
  }

  // returns the GARAGE special location (for spawn + interaction)
  getGarageLocation() {
    return this.specials.find(s => s.kind === SPECIAL_KIND.GARAGE);
  }
}
