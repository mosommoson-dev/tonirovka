import { Game } from './game/Game.js';

const game = new Game(document.getElementById('game'));
game.start();
window.__GAME__ = game;
