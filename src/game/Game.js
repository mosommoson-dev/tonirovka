import * as THREE from 'three';
import { GameScene } from '../scene/Scene.js';
import { City, SPECIAL_KIND } from '../world/City.js';
import { NPCs } from '../world/NPCs.js';
import { Vehicle } from '../vehicle/Vehicle.js';
import { CameraRig } from './Camera.js';
import { AudioEngine } from '../audio/AudioEngine.js';
import { Input } from './Input.js';
import {
  CARS, TINT_PRESETS, BODY_KITS, WHEELS, SUSPENSION,
  AUDIO_SYSTEMS, KRAKALKI, NEON_COLORS, PAINTS, EXHAUSTS,
  RADIO_STATIONS, byId,
} from './data.js';
import { HUD } from '../ui/HUD.js';
import { TuningMenu } from '../ui/TuningMenu.js';
import { RadioPanel } from '../ui/RadioPanel.js';

const GAME_HOUR_PER_REAL_SEC = 0.05; // ~20 minutes/hour real-time

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new GameScene(canvas);
    this.city = new City(this.scene.scene);
    this.npcs = new NPCs(this.scene.scene, this.city.npcSpawns);
    this.audio = new AudioEngine();
    this.cameraRig = new CameraRig(this.scene.camera);

    // money / unlocks
    this.money = 15000;
    this.ownedCars = new Set(['vaz2115']);
    this.ownedItems = new Set([
      'kit:stock','wheels:stock','suspension:stock','audio:stock',
      'krakalka:stock','exhaust:stock',
      'tint:none','tint:light','tint:medium',
      'paint:gloss-black',
    ]);

    // initial customs
    this.customs = {
      tint: 'medium',
      kit: 'stock',
      wheels: 'stock',
      suspension: 'stock',
      audio: 'stock',
      krakalka: 'stock',
      neon: 'off',
      paint: 'gloss-black',
      exhaust: 'stock',
    };

    this.vehicle = new Vehicle(this.scene.scene, CARS[0], this.customs);
    // spawn near garage
    const g = this.city.getGarageLocation();
    if (g) {
      this.vehicle.position.set(g.x, 0, g.z + 18);
      this.vehicle.heading = Math.PI; // facing -Z toward garage
    }

    this.gameTime = 0;
    this.dayCycle = 0.05;     // 0=midnight, 0.5=noon
    this.dayMode = 'night';   // 'night' | 'day'
    this.scene.setTimeOfDay(this.dayCycle);

    this.radioId = 'shanson';
    this.warningOn = false;
    this._fineCooldown = 0;

    // UI
    this.tuningMenu = new TuningMenu(this);
    this.radioPanel = new RadioPanel(this);
    HUD.setMoney(this.money);
    HUD.setTintPct(byId(TINT_PRESETS, this.customs.tint).value);
    HUD.setRadio(byId(RADIO_STATIONS, this.radioId).name, byId(RADIO_STATIONS, this.radioId).track);
    HUD.setSubVisible(false);

    // Audio bass listener → screen shake
    this.audio.bassListener = (intensity) => {
      const audio = byId(AUDIO_SYSTEMS, this.customs.audio);
      const total = intensity * (0.3 + audio.bass * 1.4);
      HUD.shake(total);
      this.cameraRig.hitShake(total * 0.55);
      // Air ride blip when bass system is loud and we're parked
      if (audio.bass >= 0.7 && Math.abs(this.vehicle.speed) < 0.5 && this.customs.suspension === 'air' && Math.random() < 0.3) {
        this.vehicle.airRideBlip();
      }
    };

    // tilt-shift overlay
    this.tiltShiftEl = document.createElement('div');
    this.tiltShiftEl.className = 'tilt-shift';
    document.body.appendChild(this.tiltShiftEl);

    // first user interaction → resume audio
    const onFirstClick = () => {
      this.audio.ensure();
      this.audio.setRadioMood(byId(RADIO_STATIONS, this.radioId).mood);
      window.removeEventListener('click', onFirstClick);
      window.removeEventListener('keydown', onFirstClick);
    };
    window.addEventListener('click', onFirstClick);
    window.addEventListener('keydown', onFirstClick);
  }

  // ── Public actions called by UI ──
  setRadio(id) {
    this.radioId = id;
    const r = byId(RADIO_STATIONS, id);
    this.audio.setRadioMood(r.mood);
    HUD.setRadio(r.name, r.track);
    this.radioPanel.refresh();
  }

  cycleRadio() {
    const idx = RADIO_STATIONS.findIndex(r => r.id === this.radioId);
    const next = RADIO_STATIONS[(idx + 1) % RADIO_STATIONS.length];
    this.setRadio(next.id);
    HUD.toast(`радио → ${next.name}`);
  }

  toggleDay() {
    this.dayMode = (this.dayMode === 'night') ? 'day' : 'night';
    this.dayCycle = (this.dayMode === 'night') ? 0.05 : 0.5;
    this.scene.setTimeOfDay(this.dayCycle);
    HUD.toast(this.dayMode === 'day' ? 'день — пацаны спят' : 'ночь — твоё время');
  }

  tryBuyAndApply(category, id) {
    let item = null, owned = false;
    switch (category) {
      case 'tint': item = byId(TINT_PRESETS, id); break;
      case 'kit': item = byId(BODY_KITS, id); break;
      case 'wheels': item = byId(WHEELS, id); break;
      case 'suspension': item = byId(SUSPENSION, id); break;
      case 'audio': item = byId(AUDIO_SYSTEMS, id); break;
      case 'krakalka': item = byId(KRAKALKI, id); break;
      case 'neon': item = byId(NEON_COLORS, id); break;
      case 'paint': item = byId(PAINTS, id); break;
      case 'exhaust': item = byId(EXHAUSTS, id); break;
      default: return;
    }
    const key = `${category}:${id}`;
    owned = this.ownedItems.has(key) || (item.price !== undefined && item.price === 0);
    if (!owned && item.price !== undefined) {
      if (this.money < item.price) {
        HUD.toast('денег не хватает 💸 — поезжай на гонку');
        return;
      }
      this.money -= item.price;
      this.ownedItems.add(key);
      HUD.toast(`куплено: ${item.name} — ₽ ${formatMoney(item.price)}`);
    }
    HUD.setMoney(this.money);
    this.customs[ keyForCategory(category) ] = id;
    this.vehicle.setCustomMany({ ...this.customs });
    if (category === 'tint') HUD.setTintPct(byId(TINT_PRESETS, id).value);
    if (category === 'audio') HUD.setSubVisible(byId(AUDIO_SYSTEMS, id).bass > 0);
  }

  tryBuyAndSwitchCar(carId) {
    const car = byId(CARS, carId);
    if (!this.ownedCars.has(carId)) {
      if (this.money < car.price) {
        HUD.toast('накопи и приходи 💵');
        return;
      }
      this.money -= car.price;
      this.ownedCars.add(carId);
      HUD.toast(`куплено: ${car.name} — ₽ ${formatMoney(car.price)}`);
      HUD.setMoney(this.money);
    }
    // reset customs (allow user to keep generic tint preset)
    this.vehicle.setCar(car);
    HUD.toast(`сел в ${car.name}`);
  }

  // ── Lifecycle ──
  start() {
    HUD.setLoaderHidden();
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this._update(dt);
      this.scene.render();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  _update(dt) {
    this.gameTime += dt;
    this.dayCycle += dt * GAME_HOUR_PER_REAL_SEC * 0.0;  // freeze unless toggled

    // Hotkeys (panel open?)
    const tuningOpen = this.tuningMenu.isOpen();
    if (Input.consumePressed('KeyT')) {
      if (tuningOpen) this.tuningMenu.close();
      else this.tuningMenu.open();
    }
    if (Input.consumePressed('Escape')) this.tuningMenu.close();
    if (!tuningOpen) {
      if (Input.consumePressed('KeyH')) this._honk();
      if (Input.consumePressed('KeyR')) this.radioPanel.toggle();
      if (Input.consumePressed('KeyC')) {
        this.cameraRig.cycleMode();
        HUD.toast(`камера: ${this.cameraRig.modeName()}`);
      }
      if (Input.consumePressed('KeyN')) this.toggleDay();
      if (Input.consumePressed('KeyB')) this.cycleRadio();
      if (Input.consumePressed('KeyE')) this._tryEnterGarage();
      if (Input.consumePressed('Backquote') || Input.consumePressed('Numpad0')) this._earnMoney(2500);
    }

    if (!tuningOpen) {
      this.vehicle.update(dt, this.gameTime);
    } else {
      // when tuning menu is open, slowly rotate camera around car for showroom look
      this.vehicle.speed *= 0.9;
      this.vehicle.lateralVel *= 0.9;
    }

    // engine sound
    const cd = this.vehicle.carDef;
    this.audio.setEngineState(this.vehicle.rpm, this.vehicle.throttle, cd.enginePitch);
    // engine volume tied to throttle / speed
    this.audio.setEngineMul(0.6 + this.vehicle.throttle * 0.5);

    // radio audio boost from system
    this.audio.setRadioBoost(byId(AUDIO_SYSTEMS, this.customs.audio).bass);

    // camera
    const parked = Math.abs(this.vehicle.speed) < 0.4 && Math.abs(this.vehicle.lateralVel) < 0.4 && tuningOpen;
    this.cameraRig.setParked(parked);
    this.cameraRig.update(dt, this.vehicle, this.gameTime);
    this.tiltShiftEl.classList.toggle('active', parked);

    // npcs
    this.npcs.update(dt);

    // ДПС tint check
    const tintVal = byId(TINT_PRESETS, this.customs.tint).value;
    const cop = this.npcs.nearestMussor(this.vehicle.position, 28);
    const dangerous = (tintVal >= 70 && cop != null && this.dayMode === 'night');
    if (dangerous && !this.warningOn) {
      this.warningOn = true;
      HUD.showWarning(true);
    } else if (!dangerous && this.warningOn) {
      this.warningOn = false;
      HUD.showWarning(false);
    }
    if (dangerous && this._fineCooldown <= 0) {
      // small fine if standing still close to mussor with dark tint
      if (Math.abs(this.vehicle.speed) < 1.0) {
        const dist = Math.hypot(this.vehicle.position.x - cop.position.x, this.vehicle.position.z - cop.position.z);
        if (dist < 12) {
          const fine = tintVal >= 90 ? 5000 : 2000;
          this.money = Math.max(0, this.money - fine);
          HUD.setMoney(this.money);
          HUD.toast(`штраф ДПС за тонировку: ₽ ${formatMoney(fine)}`);
          this._fineCooldown = 12;
        }
      }
    }
    this._fineCooldown = Math.max(0, this._fineCooldown - dt);

    // garage prompt
    const garage = this.city.getGarageLocation();
    if (garage) {
      const d = Math.hypot(this.vehicle.position.x - garage.x, this.vehicle.position.z - garage.z);
      const near = d < garage.radius + 14 && Math.abs(this.vehicle.speed) < 1.5;
      HUD.setGaragePinVisible(near && !tuningOpen);
    }

    // automoyka — if you drive over it, your tint slowly cleans (visual)
    // (For prototype: just toast when entering)
    for (const sp of this.city.specials) {
      const d = Math.hypot(this.vehicle.position.x - sp.x, this.vehicle.position.z - sp.z);
      if (d < sp.radius + 4 && this._lastNearby !== sp.kind) {
        HUD.toast(specialName(sp.kind));
        this._lastNearby = sp.kind;
      }
      if (d > sp.radius + 12 && this._lastNearby === sp.kind) {
        this._lastNearby = null;
      }
    }

    // sub pulse
    HUD.pulseSub(this.vehicle.subPulse);

    // money trickle: passive small income from cruising
    this._driveBank = (this._driveBank || 0) + Math.abs(this.vehicle.speed) * dt * 0.6;
    if (this._driveBank > 100) {
      const earned = Math.floor(this._driveBank);
      this._driveBank -= earned;
      this.money += earned;
      HUD.setMoney(this.money);
    }

    // update HUD
    HUD.setSpeed(this.vehicle.speedKmh());
    HUD.setRpm(this.vehicle.rpm);
    HUD.setGear(this.vehicle.gear);

    // simple in-game time
    const minutes = Math.max(0, Math.floor((this.gameTime / 6) % 60));
    const hour = (this.dayMode === 'night' ? 2 : 14) + Math.floor(this.gameTime / 360) % 4;
    HUD.setTime(`${String(hour).padStart(2,'0')}:${String(minutes).padStart(2,'0')}`);
  }

  _honk() {
    const k = byId(KRAKALKI, this.customs.krakalka);
    this.audio.playKrakalka(k.id);
    HUD.toast(`крякалка: ${k.name}`);
    this.npcs.honkReact(this.vehicle.position, 28);
  }

  _tryEnterGarage() {
    const garage = this.city.getGarageLocation();
    if (!garage) return;
    const d = Math.hypot(this.vehicle.position.x - garage.x, this.vehicle.position.z - garage.z);
    if (d < garage.radius + 14) {
      this.tuningMenu.open();
    } else {
      HUD.toast('подъедь к гаражу (жёлтая вывеска)');
    }
  }

  _earnMoney(n) {
    this.money += n;
    HUD.setMoney(this.money);
    HUD.toast(`+ ₽ ${formatMoney(n)} (тестовая выплата)`);
  }
}

function keyForCategory(category) {
  const m = {
    tint: 'tint', kit: 'kit', wheels: 'wheels', suspension: 'suspension',
    audio: 'audio', krakalka: 'krakalka', neon: 'neon', paint: 'paint', exhaust: 'exhaust',
  };
  return m[category];
}

function specialName(kind) {
  return ({
    [SPECIAL_KIND.GARAGE]: 'гараж — нажми E чтобы крутить тачку',
    [SPECIAL_KIND.AUTOZVUK]: 'автозвук — крутая музыка тут',
    [SPECIAL_KIND.SHINOMONTAZH]: 'у Ашота — диски, резина',
    [SPECIAL_KIND.RYNOK]: 'рынок — гопота с семками',
    [SPECIAL_KIND.KALYANNAYA]: 'кальянная — пацаны курят на капоте',
    [SPECIAL_KIND.AUTOMOYKA]: 'автомойка — снять тонировку (риск!)',
  })[kind] || '';
}

function formatMoney(n) {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}
