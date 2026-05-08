# ТОНИРОВКА

> 3D open-world driving / tuning game set in a post-Soviet Russian city at night.
> «Брат 2» × «Форсаж» × dvor culture.

Built with Three.js + Web Audio API. No external assets — everything is procedurally generated (geometry, textures, sounds).

## Запуск

```bash
npm install
npm run dev      # dev server at http://localhost:5173
npm run build    # production bundle in dist/
```

## Управление

| клавиша | действие |
|---------|---------|
| `W A S D` | газ / руль |
| `Space` | ручник (drift) |
| `H` | крякалка |
| `T` | тюнинг (когда у гаража) |
| `E` | войти в гараж |
| `R` | переключить радио |
| `B` | следующая радиостанция |
| `C` | сменить камеру (3rd / hood / interior / пацанский) |
| `N` | день / ночь |
| `F` | пневма (air ride: вверх / упасть) |
| `Esc` | закрыть тюнинг |

## Что внутри

### Тачки (11 шт)
ВАЗ 2115 «боевая классика» · ГАЗ 3110 · Opel Omega B · Mazda 6 GG · Honda Accord CL9 · Nissan Cefiro A33 · Toyota Camry V40 · Toyota Mark II JZX100 · BMW E39 540i · Mercedes W220 S500 · Toyota Land Cruiser 200

### Тюнинг
- **Тонировка** — ползунок 0–95% (после 70% ловят менты)
- **Краска** — 10 цветов, включая хамелеон, хром, золото, камуфляж
- **Обвес** — сток / веер / D1 / Wald / оригинал / widebody
- **Диски** — штамповка / Rays Volk TE37 / Work Emotion / BBS / литые «блины» 22" / Rotiform
- **Подвеска** — сток / занижение / койловеры / static drop / **пневма** (F = взлететь/упасть)
- **Автозвук** — штатка → 1×12 → 2×15 → 4×12 → 4×15 (саб виден в багажнике, пульсирует, басы трясут экран)
- **Крякалка** — утка, паровоз, ля-ля-ля, сирена, гудок Ильича
- **Неон** — RGB-цикл, розовый, циан, фиолет, …
- **Выхлоп** — сток / прямоток / пук-пук-пук (с пламенем)

### Мир
Сетка 6×6 кварталов с панельками, дворами, светофорами, лужами на асфальте, дальним скайлайном.
Спецлокации: **гараж**, **автозвук-магазин**, **шиномонтаж у Ашота**, **рынок**, **кальянная**, **автомойка**.

### NPC
Гопники у подъезда (адидасовские полоски), бабушки, барыга с «товаром», ДПС с радаром.
Сигналишь крякалкой — оборачиваются, кто-то снимает на телефон.

### Аудио
Полностью процедурное (Web Audio API):
- Двигатель — sawtooth с RPM-driven частотой
- Радио — 4 станции (ШАНСОН / БЛАТНОЙ / HARDBASS / ЕВРО 90s) с генерируемыми басами и кикас. На каждый «кик» экран трясётся.
- Крякалки — все 6 видов

## Архитектура

```
src/
  main.js
  game/
    Game.js        # orchestrator
    Camera.js      # 5 camera modes
    Input.js       # keyboard
    data.js        # car/tuning catalog
  scene/
    Scene.js       # renderer / lights / day-night
  world/
    City.js        # procedural grid city
    NPCs.js        # 5 archetypes
    textures.js    # canvas-procedural textures
  vehicle/
    CarFactory.js  # parametric stylized car geometry
    Vehicle.js     # arcade physics + drift
  audio/
    AudioEngine.js # Web Audio: engine + radio + krakalki
  ui/
    HUD.js
    TuningMenu.js  # 10-tab deep customization panel
    RadioPanel.js
    style.css
```

---

«как будто тебе 19, 2 ночи, ты только что воткнул 4 саба в Камри, тонировка в круг, и город твой.»
