import {
  CARS, TINT_PRESETS, BODY_KITS, WHEELS, SUSPENSION,
  AUDIO_SYSTEMS, KRAKALKI, NEON_COLORS, PAINTS, EXHAUSTS, byId,
} from '../game/data.js';

const $ = (id) => document.getElementById(id);

const TABS = [
  { id: 'car',     label: 'ТАЧКА' },
  { id: 'paint',   label: 'КРАСКА' },
  { id: 'tint',    label: 'ТОНИРОВКА' },
  { id: 'kit',     label: 'ОБВЕС' },
  { id: 'wheels',  label: 'ДИСКИ' },
  { id: 'susp',    label: 'ПОДВЕСКА' },
  { id: 'audio',   label: 'АВТОЗВУК' },
  { id: 'krak',    label: 'КРЯКАЛКА' },
  { id: 'neon',    label: 'НЕОН' },
  { id: 'exhaust', label: 'ВЫХЛОП' },
];

export class TuningMenu {
  constructor(game) {
    this.game = game;
    this.activeTab = 'tint';
    this.panel = $('tuning');
    this.tabsEl = $('tuning-tabs');
    this.contentEl = $('tab-content');
    this._renderTabs();
    this.panel.addEventListener('click', (e) => {
      const t = e.target.closest('[data-close]');
      if (t && t.dataset?.close === 'tuning') this.close();
    });
    document.querySelector('#apply-look').addEventListener('click', (e) => {
      e.stopPropagation();
      this.close();
    });
    document.querySelector('.panel-header .close').addEventListener('click', (e) => {
      e.stopPropagation();
      this.close();
    });
  }

  open() {
    this.game.audio.resumeIfNeeded();
    this.panel.classList.remove('hidden');
    this._render();
  }

  close() {
    this.panel.classList.add('hidden');
  }

  isOpen() { return !this.panel.classList.contains('hidden'); }

  _renderTabs() {
    this.tabsEl.innerHTML = '';
    for (const t of TABS) {
      const b = document.createElement('button');
      b.textContent = t.label;
      b.dataset.tab = t.id;
      if (t.id === this.activeTab) b.classList.add('active');
      b.addEventListener('click', () => {
        this.activeTab = t.id;
        this._renderTabs();
        this._render();
      });
      this.tabsEl.appendChild(b);
    }
  }

  _render() {
    const c = this.game.customs;
    const v = this.game.vehicle;
    let html = '';
    switch (this.activeTab) {
      case 'car':
        html = this._renderCar(c, v);
        break;
      case 'paint':
        html = this._renderPaint(c);
        break;
      case 'tint':
        html = this._renderTint(c);
        break;
      case 'kit':
        html = this._renderOptions('kit', BODY_KITS, c.kit);
        break;
      case 'wheels':
        html = this._renderOptions('wheels', WHEELS, c.wheels);
        break;
      case 'susp':
        html = this._renderOptions('suspension', SUSPENSION, c.suspension, 'Air ride: <kbd>F</kbd> взлететь / упасть');
        break;
      case 'audio':
        html = this._renderOptions('audio', AUDIO_SYSTEMS, c.audio);
        break;
      case 'krak':
        html = this._renderKrakalki(c);
        break;
      case 'neon':
        html = this._renderNeon(c);
        break;
      case 'exhaust':
        html = this._renderOptions('exhaust', EXHAUSTS, c.exhaust);
        break;
    }
    this.contentEl.innerHTML = html;
    this._wireCommonClicks();
    if (this.activeTab === 'tint') this._wireTintSlider();
    if (this.activeTab === 'paint') this._wirePaintSwatches();
    if (this.activeTab === 'car') this._wireCarSelect();
    if (this.activeTab === 'krak') this._wireKrakBtns();
    if (this.activeTab === 'neon') this._wireNeonSwatches();
  }

  _renderCar(c, v) {
    const items = CARS.map(car => {
      const owned = this.game.ownedCars.has(car.id);
      const active = car.id === v.carDef.id;
      const klass = `option-card ${active ? 'active' : ''} ${owned ? 'owned' : ''}`;
      const buyLine = owned
        ? `<div class="price">${active ? '— текущая —' : 'нажми чтобы сесть'}</div>`
        : `<div class="price">₽ ${formatMoney(car.price)}</div>`;
      return `<div class="${klass}" data-car="${car.id}">
        <div class="name">${car.name}</div>
        <div class="desc">«${car.nick}» — ${car.drive}, ${car.engineLabel}</div>
        <div class="desc" style="margin-top:6px;color:#888">${car.description}</div>
        ${buyLine}
      </div>`;
    }).join('');
    return `<h2>ВЫБЕРИ ТАЧКУ</h2>
      <div class="option-grid">${items}</div>`;
  }

  _renderPaint(c) {
    const swatches = PAINTS.map(p => {
      const active = p.id === c.paint;
      const isCamo = p.special === 'camo';
      const isCham = p.special === 'chameleon';
      const bg = isCamo ? 'linear-gradient(45deg,#3a4a2a,#2a3520,#544a30)' :
                isCham ? 'conic-gradient(#a64dff,#00f0ff,#ffe04a,#ff2da0,#a64dff)' :
                p.hex;
      return `<div class="color-swatch ${active ? 'active' : ''}"
        data-paint="${p.id}"
        title="${p.name}"
        style="background:${bg}"></div>`;
    }).join('');
    const current = byId(PAINTS, c.paint);
    return `<h2>КРАСКА</h2>
      <div class="field">
        <label>палитра</label>
        <div class="color-row">${swatches}</div>
      </div>
      <div class="field" style="margin-top:18px;color:#aaa">
        выбрано: <b style="color:#fff">${current.name}</b>
        ${current.special === 'chameleon' ? '<i style="color:#a64dff"> — переливается на свету</i>' : ''}
        ${current.special === 'camo' ? '<i style="color:#3aff95"> — для охоты на ментов</i>' : ''}
      </div>`;
  }

  _renderTint(c) {
    const presets = TINT_PRESETS.map(p => {
      const active = p.id === c.tint;
      return `<div class="option-card ${active ? 'active' : ''}" data-tint="${p.id}">
        <div class="name">${p.name} (${p.value}%)</div>
        <div class="desc">${p.desc}</div>
        <div class="price">${p.price === 0 ? 'бесплатно' : '₽ ' + formatMoney(p.price)}</div>
      </div>`;
    }).join('');
    const cur = byId(TINT_PRESETS, c.tint);
    return `<h2>ТОНИРОВКА</h2>
      <div class="field">
        <label>уровень тонировки <span style="color:var(--neon-pink);font-weight:700">— ${cur.value}%</span></label>
        <input type="range" id="tint-slider" min="0" max="95" step="5" value="${cur.value}" />
      </div>
      <div class="field" style="margin-top:6px;color:#888;font-size:11px">
        ⚠️ темнее 70% — ДПС с радаром тормозит на месте.
      </div>
      <h2 style="margin-top:24px">пресеты</h2>
      <div class="option-grid">${presets}</div>`;
  }

  _renderOptions(category, items, currentId, hint = '') {
    const cards = items.map(o => {
      const active = o.id === currentId;
      const owned = this.game.ownedItems.has(`${category}:${o.id}`);
      const klass = `option-card ${active ? 'active' : ''} ${owned ? 'owned' : ''}`;
      const priceTxt = o.price === 0 ? 'базовый' : (owned ? 'куплено ✓' : `₽ ${formatMoney(o.price)}`);
      return `<div class="${klass}" data-cat="${category}" data-id="${o.id}">
        <div class="name">${o.name}</div>
        <div class="desc">${o.desc || ''}</div>
        <div class="price">${priceTxt}</div>
      </div>`;
    }).join('');
    return `<h2>${labelFor(category)}</h2>
      ${hint ? `<div style="color:#888;font-size:11px;margin-bottom:10px">${hint}</div>` : ''}
      <div class="option-grid">${cards}</div>`;
  }

  _renderKrakalki(c) {
    const cards = KRAKALKI.map(k => {
      const active = k.id === c.krakalka;
      const owned = this.game.ownedItems.has(`krakalka:${k.id}`);
      const klass = `option-card ${active ? 'active' : ''} ${owned ? 'owned' : ''}`;
      const priceTxt = k.price === 0 ? 'базовый' : (owned ? 'куплено ✓' : `₽ ${formatMoney(k.price)}`);
      return `<div class="${klass}" data-cat="krakalka" data-id="${k.id}">
        <div class="name">${k.name}</div>
        <div class="desc">${k.desc}</div>
        <div class="price">${priceTxt}</div>
        <button class="cta" data-test-krak="${k.id}" style="margin-top:8px;padding:6px 14px;font-size:11px;letter-spacing:1px">▶ послушать</button>
      </div>`;
    }).join('');
    return `<h2>КРЯКАЛКА</h2>
      <div style="color:#888;font-size:11px;margin-bottom:10px">в игре: <kbd>H</kbd> сигнал. NPC реагируют — оборачиваются и снимают на телефон.</div>
      <div class="option-grid">${cards}</div>`;
  }

  _renderNeon(c) {
    const swatches = NEON_COLORS.map(n => {
      const active = n.id === c.neon;
      const bg = n.hex === 'rgb' ? 'conic-gradient(#ff2da0,#00f0ff,#ffe04a,#a64dff,#ff2da0)'
              : n.hex || '#1a1a1a';
      return `<div class="color-swatch ${active ? 'active' : ''}"
        data-neon="${n.id}"
        title="${n.name}"
        style="background:${bg}"></div>`;
    }).join('');
    return `<h2>НЕОН ПОДДНИЩНЫЙ</h2>
      <div class="field">
        <label>цвет</label>
        <div class="color-row">${swatches}</div>
      </div>
      <div class="field" style="margin-top:14px;color:#aaa">
        ${byId(NEON_COLORS, c.neon).name}
      </div>`;
  }

  _wireCommonClicks() {
    this.contentEl.querySelectorAll('[data-cat]').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.dataset.testKrak !== undefined) return;
        const cat = el.dataset.cat;
        const id = el.dataset.id;
        this.game.tryBuyAndApply(cat, id);
        this._render();
      });
    });
  }

  _wireTintSlider() {
    const sl = $('tint-slider');
    const tints = TINT_PRESETS;
    sl?.addEventListener('input', () => {
      const v = parseInt(sl.value, 10);
      // pick the preset closest to v
      let best = tints[0], bd = 1e9;
      for (const p of tints) {
        const d = Math.abs(p.value - v);
        if (d < bd) { bd = d; best = p; }
      }
      this.game.tryBuyAndApply('tint', best.id);
      this._render();
    });
    this.contentEl.querySelectorAll('[data-tint]').forEach(el => {
      el.addEventListener('click', () => {
        this.game.tryBuyAndApply('tint', el.dataset.tint);
        this._render();
      });
    });
  }

  _wirePaintSwatches() {
    this.contentEl.querySelectorAll('[data-paint]').forEach(el => {
      el.addEventListener('click', () => {
        this.game.tryBuyAndApply('paint', el.dataset.paint);
        this._render();
      });
    });
  }

  _wireCarSelect() {
    this.contentEl.querySelectorAll('[data-car]').forEach(el => {
      el.addEventListener('click', () => {
        this.game.tryBuyAndSwitchCar(el.dataset.car);
        this._render();
      });
    });
  }

  _wireKrakBtns() {
    this.contentEl.querySelectorAll('[data-test-krak]').forEach(b => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.game.audio.playKrakalka(b.dataset.testKrak);
      });
    });
  }

  _wireNeonSwatches() {
    this.contentEl.querySelectorAll('[data-neon]').forEach(el => {
      el.addEventListener('click', () => {
        this.game.tryBuyAndApply('neon', el.dataset.neon);
        this._render();
      });
    });
  }
}

function formatMoney(n) {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function labelFor(category) {
  return ({
    kit: 'ОБВЕС',
    wheels: 'ДИСКИ',
    suspension: 'ПОДВЕСКА',
    audio: 'АВТОЗВУК',
    exhaust: 'ВЫХЛОП',
  })[category] || category.toUpperCase();
}
