import * as THREE from 'three';
import { byId, BODY_KITS, WHEELS, PAINTS, AUDIO_SYSTEMS, NEON_COLORS, EXHAUSTS, TINT_PRESETS } from '../game/data.js';
import { plateTexture, camoTexture } from '../world/textures.js';

// Builds a stylised low-poly car group for a given CarDef + customization.
// All visuals are recomputed when customization changes (cheap enough).

export function buildCar(carDef, customs) {
  const grp = new THREE.Group();
  grp.userData.carDef = carDef;

  const paintDef = byId(PAINTS, customs.paint);
  const kit = byId(BODY_KITS, customs.kit);
  const wheelsDef = byId(WHEELS, customs.wheels);
  const audio = byId(AUDIO_SYSTEMS, customs.audio);
  const neon = byId(NEON_COLORS, customs.neon);
  const exhaust = byId(EXHAUSTS, customs.exhaust);
  const tint = byId(TINT_PRESETS, customs.tint);

  // ── PAINT material ──
  let paintMap = null;
  if (paintDef.special === 'camo') paintMap = camoTexture();
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintDef.hex,
    map: paintMap,
    metalness: paintDef.metalness,
    roughness: paintDef.roughness,
    clearcoat: paintDef.special === 'chameleon' ? 0.8 : 0.4,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.1,
  });
  if (paintDef.special === 'chameleon') paintMat.userData.chameleon = true;

  const blackTrim = new THREE.MeshStandardMaterial({
    color: '#0c0c0e', roughness: 0.6, metalness: 0.2,
  });
  const chromeTrim = new THREE.MeshStandardMaterial({
    color: '#cccccc', roughness: 0.18, metalness: 0.95,
  });

  // dimensions
  const b = carDef.body;
  const widebody = (kit.id === 'wide' || kit.id === 'wald');
  const widthMul = widebody ? 1.10 : 1.0;
  const W = b.width * widthMul;
  const L = b.length;
  const H = b.height;

  // ── LOWER BODY (main slab) ──
  const lowerH = H * 0.5;
  const lower = new THREE.Mesh(
    new THREE.BoxGeometry(W, lowerH, L),
    paintMat,
  );
  lower.position.y = 0.3 + lowerH / 2;
  lower.castShadow = true;
  grp.add(lower);

  // ── UPPER GREENHOUSE / ROOF ──
  const roofH = H * 0.55;
  let roofW = W * 0.86;
  let roofL = L * 0.45;
  if (carDef.style === 'suv') roofL = L * 0.55;
  if (carDef.style === 'sedan-jdm') { roofL = L * 0.42; roofW = W * 0.84; }
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(roofW, roofH, roofL),
    paintMat,
  );
  roof.position.y = 0.3 + lowerH + roofH / 2;
  // forward shift toward driver side a bit
  let roofShift = -L * 0.05;
  if (carDef.style === 'sedan-classic') roofShift = -L * 0.02;
  if (carDef.style === 'sedan-merc') roofShift = -L * 0.01;
  roof.position.z = roofShift;
  roof.castShadow = true;
  grp.add(roof);

  // ── A-pillar / C-pillar slopes (cosmetic — angled boxes) ──
  const pillarMat = paintMat;
  const aPillar = new THREE.Mesh(
    new THREE.BoxGeometry(roofW, roofH, 0.02), pillarMat,
  );
  // Nope — better: hood + trunk geometry filling the gap
  // ── HOOD (slope) ──
  const hoodLength = (L - roofL) / 2 + roofShift;
  const hoodGeom = makeWedge(W * 0.94, lowerH * 0.95, hoodLength, false);
  const hood = new THREE.Mesh(hoodGeom, paintMat);
  hood.position.set(0, 0.3 + lowerH, roof.position.z + roofL / 2 + hoodLength / 2);
  hood.castShadow = true;
  grp.add(hood);

  // ── TRUNK (slope) ──
  const trunkLength = (L - roofL) / 2 - roofShift;
  const trunkGeom = makeWedge(W * 0.94, lowerH * 0.85, trunkLength, true);
  const trunk = new THREE.Mesh(trunkGeom, paintMat);
  trunk.position.set(0, 0.3 + lowerH, roof.position.z - roofL / 2 - trunkLength / 2);
  trunk.castShadow = true;
  grp.add(trunk);

  // ── WINDOWS (with tint) ──
  // tint material varies opacity 0.08 (clear) → 0.85 (almost opaque)
  const tintAmount = Math.min(0.95, tint.value / 100);
  const winOpacity = 0.18 + tintAmount * 0.65;
  const tintMat = new THREE.MeshPhysicalMaterial({
    color: '#04060c',
    transparent: true,
    opacity: winOpacity,
    transmission: Math.max(0, 0.35 - tintAmount * 0.4),
    thickness: 0.05,
    roughness: 0.05,
    metalness: 0.0,
    ior: 1.45,
    envMapIntensity: 0.4,
  });
  // four window quads attached to roof box edges
  // sides
  const sideWin = new THREE.Mesh(
    new THREE.PlaneGeometry(roofL * 0.85, roofH * 0.7),
    tintMat,
  );
  sideWin.position.set(roofW / 2 + 0.001, roof.position.y, roof.position.z);
  sideWin.rotation.y = -Math.PI / 2;
  grp.add(sideWin);
  const sideWin2 = sideWin.clone();
  sideWin2.position.x = -roofW / 2 - 0.001;
  sideWin2.rotation.y = Math.PI / 2;
  grp.add(sideWin2);
  // windshield
  const front = new THREE.Mesh(
    new THREE.PlaneGeometry(roofW * 0.92, roofH * 0.85),
    tintMat,
  );
  front.position.set(0, roof.position.y, roof.position.z + roofL / 2 + 0.001);
  front.rotation.x = -0.05;
  grp.add(front);
  const rear = front.clone();
  rear.position.z = roof.position.z - roofL / 2 - 0.001;
  rear.rotation.x = 0.05;
  rear.rotation.y = Math.PI;
  grp.add(rear);

  // ── HEADLIGHTS ──
  const headEm = new THREE.MeshStandardMaterial({
    color: '#fff7e0', emissive: '#fffae0', emissiveIntensity: 1.6,
  });
  const headlightShape = (carDef.style === 'sedan-camry')
    ? new THREE.SphereGeometry(0.18, 8, 6) // "глазки"
    : new THREE.BoxGeometry(0.5, 0.16, 0.08);
  const hlFront = hood.position.z + hoodLength / 2 - 0.05;
  const hl1 = new THREE.Mesh(headlightShape, headEm);
  hl1.position.set(W * 0.32, 0.3 + lowerH * 0.7, hlFront);
  grp.add(hl1);
  const hl2 = hl1.clone();
  hl2.position.x = -W * 0.32;
  grp.add(hl2);

  // ── TAILLIGHTS ──
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#aa1010', emissive: '#ff2222', emissiveIntensity: 0.9,
  });
  const tlBack = trunk.position.z - trunkLength / 2 + 0.02;
  const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.08), tailMat);
  tail1.position.set(W * 0.34, 0.3 + lowerH * 0.7, tlBack);
  grp.add(tail1);
  const tail2 = tail1.clone();
  tail2.position.x = -W * 0.34;
  grp.add(tail2);

  // ── BUMPERS / TRIM ──
  const trimMat = (carDef.style === 'sedan-merc' || carDef.style === 'sedan-bmw') ? chromeTrim : blackTrim;
  const trimFront = new THREE.Mesh(new THREE.BoxGeometry(W * 0.96, 0.2, 0.18), trimMat);
  trimFront.position.set(0, 0.42, hood.position.z + hoodLength / 2 + 0.1);
  grp.add(trimFront);
  const trimBack = trimFront.clone();
  trimBack.position.z = trunk.position.z - trunkLength / 2 - 0.1;
  grp.add(trimBack);

  // ── License plate ──
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.15),
    new THREE.MeshBasicMaterial({ map: plateTexture('А777ОП'), toneMapped: false }),
  );
  plate.position.set(0, 0.42, trimBack.position.z - 0.001);
  plate.rotation.y = Math.PI;
  grp.add(plate);

  // ── BODY KIT ATTACHMENTS ──
  if (kit.id === 'veep' || kit.id === 'd1' || kit.id === 'wald') {
    // rear spoiler
    const spoilerH = (kit.id === 'wald') ? 0.32 : 0.18;
    const spoilerW = (kit.id === 'wald') ? W * 0.78 : W * 0.62;
    const sp = new THREE.Mesh(
      new THREE.BoxGeometry(spoilerW, 0.06, 0.18),
      paintMat,
    );
    sp.position.set(0, 0.3 + lowerH + 0.06 + spoilerH, trunk.position.z - trunkLength * 0.2);
    const stem1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, spoilerH, 0.12), blackTrim,
    );
    stem1.position.set(spoilerW * 0.36, 0.3 + lowerH + spoilerH / 2, trunk.position.z - trunkLength * 0.2);
    const stem2 = stem1.clone();
    stem2.position.x = -spoilerW * 0.36;
    grp.add(sp, stem1, stem2);
  }
  if (kit.id === 'd1' || kit.id === 'wald' || kit.id === 'orig' || kit.id === 'wide') {
    // front lip
    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(W * 0.95, 0.08, 0.4),
      blackTrim,
    );
    lip.position.set(0, 0.18, hood.position.z + hoodLength / 2 + 0.05);
    grp.add(lip);
  }
  if (kit.id === 'wide' || kit.id === 'wald') {
    // wider fender flares
    for (const xs of [-1, 1]) for (const zs of [-1, 1]) {
      const f = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.45, 1.0),
        paintMat,
      );
      f.position.set(xs * (W / 2 + 0.06), 0.5, zs * (L / 2 - 0.9));
      grp.add(f);
    }
  }

  // ── WHEELS ──
  const wheelGroups = [];
  const r = wheelsDef.radius;
  const wheelOffsets = [
    { x: W / 2 - 0.05, z: L / 2 - 0.95 },
    { x: -W / 2 + 0.05, z: L / 2 - 0.95 },
    { x: W / 2 - 0.05, z: -L / 2 + 0.95 },
    { x: -W / 2 + 0.05, z: -L / 2 + 0.95 },
  ];
  for (const o of wheelOffsets) {
    const wg = makeWheel(r, wheelsDef);
    wg.position.set(o.x, r, o.z);
    grp.add(wg);
    wheelGroups.push(wg);
  }

  // ── SUBWOOFER (visible in trunk if audio system ≠ stock) ──
  if (audio.id === '1x12' || audio.id === '2x15' || audio.id === '4x12' || audio.id === '4x15') {
    const subCount = { '1x12': 1, '2x15': 2, '4x12': 4, '4x15': 4 }[audio.id];
    const subSize = audio.id === '4x15' ? 0.32 : audio.id === '2x15' ? 0.30 : 0.26;
    const trunkY = 0.3 + lowerH * 0.85;
    const trunkZ = trunk.position.z - trunkLength * 0.2;
    const xOff = subCount > 1 ? subSize * 0.6 : 0;
    for (let i = 0; i < subCount; i++) {
      const sx = (i % 2 === 0 ? -1 : 1) * (subCount > 2 ? xOff * 1.6 : xOff);
      const sz = (i < 2 ? 0.1 : -0.4);
      const sub = new THREE.Mesh(
        new THREE.CylinderGeometry(subSize, subSize, 0.05, 16),
        new THREE.MeshStandardMaterial({ color: '#0c0c0c', roughness: 0.95 }),
      );
      sub.rotation.x = Math.PI / 2;
      sub.position.set(sx, trunkY, trunkZ + sz);
      sub.userData.isSub = true;
      grp.add(sub);
      // cone center
      const cone = new THREE.Mesh(
        new THREE.SphereGeometry(subSize * 0.45, 12, 8),
        new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.6 }),
      );
      cone.position.copy(sub.position);
      cone.userData.isSubCone = true;
      grp.add(cone);
    }
  }

  // ── NEON UNDERGLOW ──
  if (neon.id !== 'off') {
    const glowColor = neon.hex === 'rgb' ? '#ff2da0' : neon.hex;
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 1.2, L * 1.2),
      new THREE.MeshBasicMaterial({
        color: glowColor, transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }),
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.05;
    glow.userData.neon = true;
    glow.userData.isRgb = neon.hex === 'rgb';
    grp.add(glow);
    // a real point light for fake bloom
    const nlight = new THREE.PointLight(glowColor, 0.9, 6, 2);
    nlight.position.y = 0.4;
    nlight.userData.neon = true;
    nlight.userData.isRgb = neon.hex === 'rgb';
    grp.add(nlight);
  }

  // ── EXHAUST tip ──
  const exhaustGeom = new THREE.CylinderGeometry(0.06, 0.08, 0.2, 8);
  const exhaustTip = new THREE.Mesh(exhaustGeom, chromeTrim);
  exhaustTip.rotation.x = Math.PI / 2;
  exhaustTip.position.set(W * 0.25, 0.32, trimBack.position.z - 0.05);
  grp.add(exhaustTip);
  if (exhaust.id === 'pukpuk') {
    // dual tips, bigger
    exhaustTip.scale.set(1.4, 1.4, 1.4);
    const tip2 = exhaustTip.clone();
    tip2.position.x = -W * 0.25;
    grp.add(tip2);
  }

  // ── HEADLIGHT GROUND GLOW (flat ellipse on road) ──
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#fff5c8', transparent: true, opacity: 0.32,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const beamGeom = new THREE.PlaneGeometry(W * 1.15, 12);
  const beam1 = new THREE.Mesh(beamGeom, beamMat);
  beam1.rotation.x = -Math.PI / 2;
  beam1.position.set(0, 0.02, hl1.position.z + 5.5);
  beam1.userData.beam = true;
  grp.add(beam1);
  // tiny halo around bulbs
  const haloMat = new THREE.SpriteMaterial({
    color: '#fff5c8', transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const halo1 = new THREE.Sprite(haloMat);
  halo1.scale.set(0.7, 0.7, 1);
  halo1.position.copy(hl1.position);
  grp.add(halo1);
  const halo2 = new THREE.Sprite(haloMat.clone());
  halo2.scale.set(0.7, 0.7, 1);
  halo2.position.copy(hl2.position);
  grp.add(halo2);

  // anchor data
  grp.userData.dimensions = { W, L, H, lowerH, hoodLength, trunkLength, roofL };
  grp.userData.wheelGroups = wheelGroups;
  grp.userData.suspensionId = customs.suspension;
  grp.userData.paintMat = paintMat;

  return grp;
}

// ─── helper: trapezoidal wedge (slope on top) ───
function makeWedge(width, height, length, reversed) {
  // Build a custom buffer geometry: a ramp shape with the high side toward the cabin.
  const w = width, h = height, l = length;
  // 8 vertices, 12 triangles
  // Front face is "high" side (next to cabin), back face is "low" side (the hood/trunk tip)
  const v = [
    // bottom
    [-w/2, 0, -l/2],
    [ w/2, 0, -l/2],
    [ w/2, 0,  l/2],
    [-w/2, 0,  l/2],
    // top — slopes down toward back (l/2 in +z)
    [-w/2, h, -l/2],
    [ w/2, h, -l/2],
    [ w/2, h * 0.4,  l/2],
    [-w/2, h * 0.4,  l/2],
  ];
  if (reversed) {
    // for trunk: high side at +z, low side at -z (front of wedge is the trunk top)
    v[4][2] = -l/2; v[5][2] = -l/2;
    v[6][2] =  l/2; v[7][2] =  l/2;
    v[4][1] = h * 0.6; v[5][1] = h * 0.6;
    v[6][1] = h;       v[7][1] = h;
  }
  const positions = [];
  const idx = [
    [0,1,2],[0,2,3],         // bottom
    [4,6,5],[4,7,6],         // top
    [0,4,5],[0,5,1],         // front
    [3,2,6],[3,6,7],         // back
    [1,5,6],[1,6,2],         // right
    [0,3,7],[0,7,4],         // left
  ];
  for (const tri of idx) for (const i of tri) positions.push(...v[i]);
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

// ─── helper: wheel ───
function makeWheel(r, def) {
  const grp = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: '#0a0a0a', roughness: 0.95 });
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, 0.32, 18),
    tireMat,
  );
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  grp.add(tire);

  // rim
  let rimColor = '#cccccc';
  if (def.id === 'te37') rimColor = '#c9a04a';      // gold
  if (def.id === 'work') rimColor = '#202020';
  if (def.id === 'bbs') rimColor = '#dadada';
  if (def.id === 'bliny') rimColor = '#e8e8ec';
  if (def.id === 'rotiform') rimColor = '#404044';
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor, metalness: 0.92, roughness: 0.18,
  });
  const rimDisk = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.85, r * 0.85, 0.34, 18),
    rimMat,
  );
  rimDisk.rotation.z = Math.PI / 2;
  grp.add(rimDisk);

  // spokes
  const spokeMat = rimMat;
  const spokeCount = def.spokes === 'six' ? 6
                   : def.spokes === 'three' ? 3
                   : def.spokes === 'fan' ? 10
                   : def.spokes === 'mesh' ? 12
                   : def.spokes === 'multi' ? 16
                   : 5;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, r * 1.5, 0.36),
      spokeMat,
    );
    spoke.rotation.x = Math.PI / 2;
    spoke.rotation.y = a;
    grp.add(spoke);
  }

  // center cap
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.18, r * 0.18, 0.36, 12),
    new THREE.MeshStandardMaterial({ color: '#1a1a1a', metalness: 0.6, roughness: 0.4 }),
  );
  cap.rotation.z = Math.PI / 2;
  grp.add(cap);

  return grp;
}
