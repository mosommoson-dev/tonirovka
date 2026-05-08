import { RADIO_STATIONS } from '../game/data.js';

const $ = (id) => document.getElementById(id);

export class RadioPanel {
  constructor(game) {
    this.game = game;
    this.el = $('radio-overlay');
    this.list = $('radio-list');
    this._render();
    this._timer = null;
  }

  _render() {
    this.list.innerHTML = '';
    for (const r of RADIO_STATIONS) {
      const li = document.createElement('li');
      li.textContent = r.name;
      if (r.id === this.game.radioId) li.classList.add('active');
      li.addEventListener('click', () => this.game.setRadio(r.id));
      this.list.appendChild(li);
    }
  }

  toggle() {
    this.el.classList.toggle('hidden');
    this._render();
    if (!this.el.classList.contains('hidden')) {
      // auto-hide after 5s of no interaction
      clearTimeout(this._timer);
      this._timer = setTimeout(() => this.el.classList.add('hidden'), 5000);
    }
  }

  refresh() { this._render(); }
}
