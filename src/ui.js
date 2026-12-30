import { BLOCK, CELL, GRID, ROAD } from './config.js';
import { DEFAULT_LANGUAGE, translate, translateName } from './i18n.js';

const moneyText = (value, language) =>
  `${Math.floor(value).toLocaleString(language === 'en' ? 'en-GB' : 'pt-PT')} €`;
const timeText = seconds => {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
};

export class UI {
  constructor(world) {
    this.world = world;
    this.elements = Object.fromEntries([
      'menu', 'gameover', 'hud', 'menu-btn', 'controls', 'rob-box', 'rob-title',
      'rob-bar', 'radio', 'wanted-stars', 'cash-txt', 'time-txt', 'cops-txt',
      'hp-bar', 'nitro-bar', 'final-stats', 'menu-top-cash', 'menu-top-time',
      'go-top-cash', 'go-top-time', 'minimap', 'map-canvas', 'map-coordinates',
      'action-hint', 'touch-controls', 'rotate-prompt', 'error-message'
    ].map(id => [id, document.getElementById(id)]));
    this.mapContext = this.elements['map-canvas'].getContext('2d');
    this.bestCash = Number(localStorage.getItem('fp3d_best_cash') || 0);
    this.bestTime = Number(localStorage.getItem('fp3d_best_time') || 0);
    this.language = localStorage.getItem('fp3d_language') === 'en' ? 'en' : DEFAULT_LANGUAGE;
    this.setLanguage(this.language, false);
    this.updateRecords(0, 0);
  }

  t(key, values) {
    return translate(this.language, key, values);
  }

  translateName(name) {
    return translateName(name, this.language);
  }

  setLanguage(language, persist = true) {
    this.language = language === 'en' ? 'en' : DEFAULT_LANGUAGE;
    if (persist) localStorage.setItem('fp3d_language', this.language);
    document.documentElement.lang = this.language === 'en' ? 'en' : 'pt-PT';
    document.title = this.t('gameName');

    const text = (id, key) => { document.getElementById(id).textContent = this.t(key); };
    const ids = [
      ['menu-eyebrow', 'eyebrow'], ['title-start', 'brandStart'], ['title-end', 'brandEnd'],
      ['menu-tagline', 'tagline'], ['legend-shop', 'shop'], ['legend-jewelry', 'jewelry'],
      ['legend-museum', 'museum'], ['legend-bank', 'bank'], ['menu-cash-label', 'topCash'],
      ['menu-time-label', 'topTime'], ['go-cash-label', 'topCash'], ['go-time-label', 'topTime'],
      ['start-btn', 'start'], ['menu-hint', 'menuHint'],
      ['language-label', 'language'], ['gameover-eyebrow', 'caughtEyebrow'],
      ['gameover-start', 'caughtStart'], ['gameover-end', 'caughtEnd'], ['restart-btn', 'retry'],
      ['cash-label', 'hudCash'], ['time-label', 'hudTime'], ['police-label', 'hudPolice'],
      ['armor-label', 'armor'], ['nitro-label', 'nitro'], ['controls-title', 'controlsTitle'],
      ['controls-drive', 'drive'], ['controls-steer', 'steer'], ['controls-enter', 'enterExit'],
      ['controls-sprint', 'sprint'], ['controls-camera', 'camera'], ['controls-sound', 'sound'],
      ['controls-menu', 'menu'], ['menu-button-label', 'menuButton'], ['rob-title', 'robbing'], ['map-title', 'radar'],
      ['map-legend-player', 'legendPlayer'], ['map-legend-target', 'legendTarget'],
      ['map-legend-car', 'legendCar'], ['map-legend-police', 'legendPolice'],
      ['rotate-title', 'rotateTitle'], ['rotate-message', 'rotateMessage'],
      ['touch-enter-label', 'touchEnter'], ['touch-camera-label', 'touchCamera'],
      ['footer-nitro', 'footerNitro'], ['footer-nitro-touch', 'footerNitro'],
      ['footer-run', 'footerRun']
    ];
    for (const [id, key] of ids) {
      if (id === 'rob-title') continue;
      text(id, key);
    }

    document.getElementById('language-pt').setAttribute('aria-pressed', String(this.language === 'pt'));
    document.getElementById('language-en').setAttribute('aria-pressed', String(this.language === 'en'));
    this.elements.minimap.setAttribute('aria-label', this.t('radar'));
    this.elements['touch-controls'].setAttribute('aria-label', this.t('touchControls'));
    for (const [id, key] of [
      ['touch-forward', 'touchForward'], ['touch-left', 'touchLeft'],
      ['touch-back', 'touchBack'], ['touch-right', 'touchRight']
    ]) document.getElementById(id).setAttribute('aria-label', this.t(key));
    this.world.setLanguage(this.language);
  }

  setDeviceLayout({ mobile, landscape, playing }) {
    this.elements['touch-controls'].classList.toggle('hidden', !(mobile && landscape && playing));
    this.elements['rotate-prompt'].classList.toggle('hidden', !(mobile && !landscape));
  }

  updateRecords(cash, time) {
    if (cash > this.bestCash) {
      this.bestCash = cash;
      localStorage.setItem('fp3d_best_cash', String(cash));
    }
    if (time > this.bestTime) {
      this.bestTime = time;
      localStorage.setItem('fp3d_best_time', String(time));
    }
    for (const id of ['menu-top-cash', 'go-top-cash']) this.elements[id].textContent = moneyText(this.bestCash, this.language);
    for (const id of ['menu-top-time', 'go-top-time']) this.elements[id].textContent = timeText(this.bestTime);
  }

  showMenu() {
    this.elements.menu.classList.remove('hidden');
    this.elements.gameover.classList.add('hidden');
    for (const id of ['hud', 'menu-btn', 'controls', 'rob-box', 'radio', 'minimap', 'action-hint', 'touch-controls', 'rotate-prompt']) this.elements[id].classList.add('hidden');
  }

  startGame() {
    this.elements.menu.classList.add('hidden');
    this.elements.gameover.classList.add('hidden');
    for (const id of ['hud', 'menu-btn', 'controls', 'radio', 'minimap']) this.elements[id].classList.remove('hidden');
    this.elements['rob-box'].classList.add('hidden');
  }

  showGameOver(game) {
    this.elements['rob-box'].classList.add('hidden');
    this.elements['menu-btn'].classList.add('hidden');
    this.elements['action-hint'].classList.add('hidden');
    this.elements.gameover.classList.remove('hidden');
    this.elements['final-stats'].textContent = this.t('finalStats', {
      cash: moneyText(game.cash, this.language),
      time: timeText(game.chaseTime),
      wanted: game.wanted
    });
    this.updateRecords(game.cash, game.chaseTime);
  }

  setRadio(message) {
    this.elements.radio.textContent = this.t('radio', { message });
  }

  setActionHint(message) {
    const element = this.elements['action-hint'];
    element.textContent = message;
    element.classList.toggle('hidden', !message);
  }

  setWanted(level) {
    this.elements['wanted-stars'].innerHTML = Array.from({ length: 5 }, (_, index) =>
      `<span class="${index < level ? 'active' : ''}">${index < level ? '★' : '☆'}</span>`
    ).join('');
  }

  showRobbery(target, progress) {
    if (!target) {
      this.elements['rob-box'].classList.add('hidden');
      return;
    }
    this.elements['rob-box'].classList.remove('hidden');
    this.elements['rob-title'].textContent = this.t('robbing', {
      name: this.translateName(target.name),
      reward: moneyText(target.reward, this.language)
    });
    this.elements['rob-bar'].style.width = `${Math.min(100, progress * 100)}%`;
  }

  update(game) {
    this.elements['cash-txt'].textContent = moneyText(game.cash, this.language);
    this.elements['time-txt'].textContent = timeText(game.chaseTime);
    this.elements['cops-txt'].textContent = `${game.cops.length} / ${game.helicopters.length}`;
    this.elements['hp-bar'].style.width = `${Math.max(0, game.player.hp)}%`;
    this.elements['nitro-bar'].style.width = `${game.player.nitro}%`;
    this.drawMinimap(game);
  }

  drawMinimap(game) {
    const canvas = this.elements['map-canvas'];
    const ctx = this.mapContext;
    const center = canvas.width / 2;
    const radius = 650;
    const scale = (center - 10) / radius;
    const player = game.player;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, center - 3, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#20372e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(center, center);
    ctx.rotate(-player.angle);
    ctx.scale(scale, scale);
    ctx.translate(-player.x, -player.z);

    const minX = player.x - radius - BLOCK;
    const maxX = player.x + radius + BLOCK;
    const minZ = player.z - radius - BLOCK;
    const maxZ = player.z + radius + BLOCK;
    for (let row = 0; row < GRID; row++) {
      for (let column = 0; column < GRID; column++) {
        const x = ROAD + column * CELL;
        const z = ROAD + row * CELL;
        if (x + BLOCK < minX || x > maxX || z + BLOCK < minZ || z > maxZ) continue;
        ctx.fillStyle = '#66716d';
        ctx.fillRect(x, z, BLOCK, BLOCK);
      }
    }

    ctx.fillStyle = '#363e43';
    for (let index = 0; index <= GRID; index++) {
      const road = ROAD / 2 + index * CELL;
      if (road >= minX && road <= maxX) ctx.fillRect(road - ROAD / 2, minZ, ROAD, maxZ - minZ);
      if (road >= minZ && road <= maxZ) ctx.fillRect(minX, road - ROAD / 2, maxX - minX, ROAD);
    }
    ctx.strokeStyle = 'rgba(229, 236, 234, .48)';
    ctx.lineWidth = 4;
    ctx.setLineDash([34, 42]);
    for (let index = 0; index <= GRID; index++) {
      const road = ROAD / 2 + index * CELL;
      if (road >= minX && road <= maxX) {
        ctx.beginPath();
        ctx.moveTo(road, minZ);
        ctx.lineTo(road, maxZ);
        ctx.stroke();
      }
      if (road >= minZ && road <= maxZ) {
        ctx.beginPath();
        ctx.moveTo(minX, road);
        ctx.lineTo(maxX, road);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);

    for (const building of this.world.buildings) {
      if (building.x + building.width < minX || building.x > maxX ||
          building.z + building.depth < minZ || building.z > maxZ) continue;
      ctx.fillStyle = 'rgba(8, 15, 20, .38)';
      ctx.fillRect(building.x + 8, building.z + 8, building.width, building.depth);
      ctx.fillStyle = building.kind === 'shop' ? '#c0b69e'
        : building.kind === 'bank' ? '#bbc4c8'
          : building.kind === 'jewelry' ? '#737d83'
            : building.kind === 'museum' ? '#d0cabe'
              : building.kind === 'police' ? '#8ba5b3'
                : '#a1a398';
      ctx.fillRect(building.x, building.z, building.width, building.depth);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.fillRect(building.x, building.z, building.width, 12);
      ctx.strokeStyle = 'rgba(17, 26, 31, .62)';
      ctx.lineWidth = 5;
      ctx.strokeRect(building.x, building.z, building.width, building.depth);
    }

    for (const car of this.world.parkedCars) {
      if (Math.abs(car.x - player.x) > radius || Math.abs(car.z - player.z) > radius) continue;
      ctx.save();
      ctx.translate(car.x, car.z);
      ctx.rotate(car.angle);
      ctx.fillStyle = '#11171d';
      ctx.fillRect(-12, -25, 24, 50);
      ctx.fillStyle = `#${(car.color ?? 0xe82143).toString(16).padStart(6, '0')}`;
      ctx.fillRect(-9, -22, 18, 44);
      ctx.fillStyle = 'rgba(190, 225, 239, .85)';
      ctx.fillRect(-7, -11, 14, 17);
      ctx.restore();
    }

    for (const target of this.world.targets) {
      if (target.cooldown > 0 || Math.abs(target.x - player.x) > radius || Math.abs(target.z - player.z) > radius) continue;
      ctx.fillStyle = target.stars > 1 ? '#c787ff' : '#ffd15a';
      ctx.beginPath();
      ctx.arc(target.x, target.z, target.stars > 1 ? 19 : 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    for (const station of this.world.stations) {
      if (Math.abs(station.x - player.x) > radius || Math.abs(station.z - player.z) > radius) continue;
      ctx.fillStyle = '#48b9ff';
      ctx.fillRect(station.x - 16, station.z - 16, 32, 32);
      ctx.fillStyle = '#f2fbff';
      ctx.fillRect(station.x - 4, station.z - 12, 8, 24);
      ctx.fillRect(station.x - 12, station.z - 4, 24, 8);
    }

    for (const cop of game.cops) {
      if (Math.abs(cop.x - player.x) > radius || Math.abs(cop.z - player.z) > radius) continue;
      ctx.fillStyle = 'rgba(255,70,91,.28)';
      ctx.beginPath();
      ctx.arc(cop.x, cop.z, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff465b';
      ctx.beginPath();
      ctx.arc(cop.x, cop.z, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(200, 223, 232, .68)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(center, center, center - 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(center, center);
    ctx.fillStyle = 'rgba(74, 199, 255, .28)';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = game.player.onFoot ? '#b9f4ff' : '#f7fbff';
    ctx.strokeStyle = '#137ca9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (game.player.onFoot) {
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
    } else {
      ctx.moveTo(0, -14);
      ctx.lineTo(9, 10);
      ctx.lineTo(0, 6);
      ctx.lineTo(-9, 10);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const column = Math.max(1, Math.min(GRID, Math.floor(player.x / CELL) + 1));
    const row = Math.max(1, Math.min(GRID, Math.floor(player.z / CELL) + 1));
    this.elements['map-coordinates'].textContent = this.t('neighborhood', {
      row: String(row).padStart(2, '0'),
      column: String(column).padStart(2, '0')
    });
  }

  showError(error) {
    this.elements['error-message'].textContent = this.t('initError', { message: error.message });
    this.elements['error-message'].classList.remove('hidden');
  }

  hideError() {
    this.elements['error-message'].classList.add('hidden');
  }
}
