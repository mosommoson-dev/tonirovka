import * as THREE from 'three';

const MODES = ['chase', 'hood', 'interior', 'pacanskij', 'parked'];

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.modeIdx = 0;
    this.shake = 0;
    this._tmpV = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._desired = new THREE.Vector3();
    this._lookAt = new THREE.Vector3();
  }

  cycleMode() {
    this.modeIdx = (this.modeIdx + 1) % (MODES.length - 1); // skip 'parked' from cycle
  }

  setParked(parked) {
    if (parked) this.modeIdx = MODES.indexOf('parked');
    else if (MODES[this.modeIdx] === 'parked') this.modeIdx = 0;
  }

  hitShake(amount) { this.shake = Math.min(1.5, this.shake + amount); }

  update(dt, vehicle, gameTime) {
    const mode = MODES[this.modeIdx];
    const heading = vehicle.heading;
    const fwd = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
    const right = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
    const pos = vehicle.position;

    let camPos = this._tmpV;
    let lookPos = this._tmpV2;
    if (mode === 'chase') {
      camPos.set(
        pos.x - fwd.x * 7 + right.x * 0.0,
        pos.y + 3.2,
        pos.z - fwd.z * 7,
      );
      lookPos.set(pos.x + fwd.x * 4, pos.y + 1.0, pos.z + fwd.z * 4);
    } else if (mode === 'hood') {
      camPos.set(
        pos.x + fwd.x * 1.6,
        pos.y + 1.05,
        pos.z + fwd.z * 1.6,
      );
      lookPos.set(pos.x + fwd.x * 6, pos.y + 0.9, pos.z + fwd.z * 6);
    } else if (mode === 'interior') {
      camPos.set(
        pos.x - right.x * 0.35 + fwd.x * 0.05,
        pos.y + 1.15,
        pos.z - right.z * 0.35 + fwd.z * 0.05,
      );
      lookPos.set(pos.x + fwd.x * 5, pos.y + 1.0, pos.z + fwd.z * 5);
    } else if (mode === 'pacanskij') {
      camPos.set(
        pos.x - fwd.x * 5 + right.x * 4,
        pos.y + 0.55,
        pos.z - fwd.z * 5 + right.z * 4,
      );
      lookPos.set(pos.x, pos.y + 0.5, pos.z);
    } else if (mode === 'parked') {
      const orbit = gameTime * 0.25;
      camPos.set(
        pos.x + Math.cos(orbit) * 6.5,
        pos.y + 1.6 + Math.sin(orbit * 0.7) * 0.4,
        pos.z + Math.sin(orbit) * 6.5,
      );
      lookPos.set(pos.x, pos.y + 0.6, pos.z);
    }

    // smoothing
    this.camera.position.lerp(camPos, Math.min(1, dt * (mode === 'parked' ? 4 : 8)));

    // shake
    if (this.shake > 0) {
      const k = this.shake;
      this.camera.position.x += (Math.random() - 0.5) * 0.18 * k;
      this.camera.position.y += (Math.random() - 0.5) * 0.10 * k;
      this.camera.position.z += (Math.random() - 0.5) * 0.18 * k;
      this.shake = Math.max(0, this.shake - dt * 3);
    }

    this.camera.lookAt(lookPos);
  }

  modeName() { return MODES[this.modeIdx]; }
}
