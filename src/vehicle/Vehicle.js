import * as THREE from 'three';
import { byId, SUSPENSION } from '../game/data.js';
import { Input } from '../game/Input.js';
import { buildCar } from './CarFactory.js';

// Arcade vehicle physics on a flat plane. Tracks pos, heading, velocity.
// Drift behaviour controlled by lateral-grip coefficient that depends on
// drive type, handbrake state, and speed.

export class Vehicle {
  constructor(scene, carDef, customs) {
    this.scene = scene;
    this.carDef = carDef;
    this.customs = { ...customs };
    this.group = new THREE.Group();
    this.scene.add(this.group);

    // physics state
    this.position = new THREE.Vector3(0, 0, 0);
    this.heading = 0;            // radians (0 = +Z forward)
    this.speed = 0;              // m/s along heading
    this.lateralVel = 0;         // m/s sideways (for drift)
    this.angularVel = 0;
    this.steer = 0;              // -1..1 normalized
    this.handbrake = false;
    this.airRideOffset = 0;      // hop height for "F"
    this.airRideTarget = 0;
    this.suspensionRide = 0;     // negative = lowered

    // gameplay
    this.gear = 'D';
    this.rpm = 0.18;
    this.throttle = 0;
    this.brake = 0;
    this.subPulse = 0;
    this.bassEnergy = 0;

    this.carMesh = null;
    this.rebuild();
  }

  setCustom(key, value) {
    this.customs[key] = value;
    this.rebuild();
  }
  setCustomMany(patch) {
    Object.assign(this.customs, patch);
    this.rebuild();
  }
  setCar(carDef) {
    this.carDef = carDef;
    this.rebuild();
  }

  rebuild() {
    if (this.carMesh) {
      this.group.remove(this.carMesh);
      this.carMesh.traverse?.((c) => {
        if (c.geometry) c.geometry.dispose?.();
        if (c.material) {
          const mats = Array.isArray(c.material) ? c.material : [c.material];
          mats.forEach(m => m.dispose?.());
        }
      });
    }
    this.carMesh = buildCar(this.carDef, this.customs);
    this.group.add(this.carMesh);
    this.suspensionRide = byId(SUSPENSION, this.customs.suspension).ride;
  }

  // ── physics step ──
  update(dt, gameTime) {
    // controls
    const throttleIn = Input.isDown('KeyW') || Input.isDown('ArrowUp') ? 1 : 0;
    const brakeIn = Input.isDown('KeyS') || Input.isDown('ArrowDown') ? 1 : 0;
    const steerLeft = Input.isDown('KeyA') || Input.isDown('ArrowLeft') ? 1 : 0;
    const steerRight = Input.isDown('KeyD') || Input.isDown('ArrowRight') ? 1 : 0;
    this.handbrake = Input.isDown('Space');

    this.throttle = throttleIn;
    this.brake = brakeIn;
    const targetSteer = (steerRight - steerLeft) * 1.0;
    // smooth steer
    const steerSpeed = 4.5 - Math.min(2.0, Math.abs(this.speed) * 0.04);
    this.steer += (targetSteer - this.steer) * Math.min(1, dt * steerSpeed);

    // gear
    if (this.speed < -0.4) this.gear = 'R';
    else if (Math.abs(this.speed) < 0.5) this.gear = 'N';
    else this.gear = 'D';

    // engine accel
    const power = 12 + 8 * (this.carDef.accel - 1.0);   // m/s^2 base
    const topMs = this.carDef.topSpeed / 3.6;
    let accel = 0;
    if (throttleIn) {
      accel = power * (1 - Math.min(1, Math.max(0, this.speed) / topMs));
      if (this.speed < -0.5) accel = power * 1.2; // strong "stop reverse"
    }
    if (brakeIn) {
      if (this.speed > 0.3) accel -= power * 1.6;
      else accel -= power * 0.5; // reverse
    }
    // drag
    const drag = 0.5 + 0.0008 * this.speed * this.speed;
    if (this.speed > 0) accel -= drag;
    else if (this.speed < 0) accel += drag;
    this.speed += accel * dt;

    // steering → yaw rate (proportional to speed, capped)
    const wheelbase = this.carDef.body.length * 0.55;
    const yawRate = (this.speed / wheelbase) * Math.tan(this.steer * 0.55);
    this.heading += yawRate * dt;

    // lateral / drift (very simplified)
    const driveGripBase = (this.carDef.drive === 'AWD') ? 6.5
                        : (this.carDef.drive === 'FWD') ? 5.5
                        : 4.5;
    let grip = driveGripBase;
    if (this.handbrake) grip *= 0.18;          // big slide
    if (Math.abs(this.speed) > 8 && this.handbrake) grip *= 0.6;
    // lateral velocity decays toward 0 by grip; high speed turns inject some
    const lateralImpulse = -this.steer * Math.min(8, Math.abs(this.speed) * 0.08) * (this.handbrake ? 1.6 : 0.6);
    this.lateralVel += lateralImpulse * dt;
    this.lateralVel *= Math.exp(-grip * dt);

    // movement
    const forwardX = Math.sin(this.heading);
    const forwardZ = Math.cos(this.heading);
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);
    const dx = (forwardX * this.speed + rightX * this.lateralVel) * dt;
    const dz = (forwardZ * this.speed + rightZ * this.lateralVel) * dt;
    this.position.x += dx;
    this.position.z += dz;

    // air ride hop
    if (Input.consumePressed('KeyF')) {
      this.airRideTarget = this.airRideTarget > 0.05 ? 0 : 0.5;
    }
    this.airRideOffset += (this.airRideTarget - this.airRideOffset) * Math.min(1, dt * 6);

    // rpm: ties to speed % topSpeed (1 fake gear, but it sounds good enough)
    const speedFrac = Math.min(1, Math.abs(this.speed) / topMs);
    const targetRpm = throttleIn
      ? 0.45 + speedFrac * 0.55 + Math.sin(gameTime * 9) * 0.02
      : 0.18 + speedFrac * 0.2;
    this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * 4);

    // visual transform
    const yBase = 0 + this.suspensionRide + this.airRideOffset;
    this.group.position.set(this.position.x, yBase, this.position.z);
    this.group.rotation.y = this.heading;
    // slight body roll on steer
    if (this.carMesh) {
      const targetRoll = -this.steer * 0.06 * Math.min(1, Math.abs(this.speed) / 12);
      const targetPitch = (throttleIn - brakeIn) * 0.025;
      this.carMesh.rotation.z += (targetRoll - this.carMesh.rotation.z) * Math.min(1, dt * 6);
      this.carMesh.rotation.x += (-targetPitch - this.carMesh.rotation.x) * Math.min(1, dt * 6);
    }

    // wheel spin
    if (this.carMesh && this.carMesh.userData.wheelGroups) {
      const r = this.carMesh.userData.wheelGroups[0].children[0].geometry.parameters?.radiusTop || 0.36;
      const spin = (this.speed * dt) / r;
      this.carMesh.userData.wheelGroups.forEach((wg, i) => {
        wg.rotation.x += spin;
        // front wheels turn
        if (i < 2) wg.rotation.y = this.steer * 0.45;
      });
    }

    // sub pulse
    this.bassEnergy = Math.max(0, this.bassEnergy - dt * 1.5);
    if (Math.random() < 0.18) this.bassEnergy += 0.05;
    this.subPulse = Math.sin(gameTime * 8) * 0.5 + 0.5;
    if (this.carMesh) {
      this.carMesh.traverse((c) => {
        if (c.userData.isSubCone) {
          const s = 1 + 0.18 * Math.sin(gameTime * 12);
          c.scale.set(s, s, s);
        }
        if (c.userData.neon && c.userData.isRgb) {
          if (c.material) {
            const hue = (gameTime * 0.15) % 1;
            c.material.color.setHSL(hue, 1, 0.5);
          } else if (c.color) {
            const hue = (gameTime * 0.15) % 1;
            c.color.setHSL(hue, 1, 0.5);
          }
        }
        if (c.userData.beam) {
          // hide beams during day
        }
      });
      // chameleon paint shifts hue with viewing
      if (this.carMesh.userData.paintMat?.userData.chameleon) {
        const hue = (gameTime * 0.04) % 1;
        this.carMesh.userData.paintMat.color.setHSL(hue, 0.8, 0.55);
      }
    }
  }

  toggleAirRide() {
    this.airRideTarget = this.airRideTarget > 0.05 ? 0 : 0.5;
  }

  // small "hop" pulse trigger when bass drops (pneumatic)
  airRideBlip() {
    this.airRideOffset = 0.35;
  }

  speedKmh() { return Math.abs(this.speed) * 3.6; }
}
