(() => {
  'use strict';

  const MAP_SIZE = 15;
  const PLAYER_RADIUS = 0.18;
  const CRYSTAL_COUNT = 3;

  function createRng(seed) {
    let value = seed >>> 0;
    return () => {
      value += 0x6d2b79f5;
      let result = value;
      result = Math.imul(result ^ (result >>> 15), result | 1);
      result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(items, rng) {
    for (let index = items.length - 1; index > 0; index -= 1) {
      const target = Math.floor(rng() * (index + 1));
      [items[index], items[target]] = [items[target], items[index]];
    }
    return items;
  }

  function keyOf(x, y) {
    return `${x},${y}`;
  }

  function getDistances(grid) {
    const distances = new Map([[keyOf(1, 1), 0]]);
    const queue = [[1, 1]];
    for (let index = 0; index < queue.length; index += 1) {
      const [x, y] = queue[index];
      const distance = distances.get(keyOf(x, y));
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nextX = x + dx;
        const nextY = y + dy;
        const key = keyOf(nextX, nextY);
        if (nextX < 0 || nextY < 0 || nextY >= grid.length || nextX >= grid[0].length || grid[nextY][nextX] !== 0 || distances.has(key)) {
          continue;
        }
        distances.set(key, distance + 1);
        queue.push([nextX, nextY]);
      }
    }
    return distances;
  }

  function generateLevel(seed = 1) {
    const rng = createRng(seed);
    const grid = Array.from({ length: MAP_SIZE }, () => Array(MAP_SIZE).fill(1));
    const stack = [[1, 1]];
    grid[1][1] = 0;

    while (stack.length > 0) {
      const [x, y] = stack[stack.length - 1];
      const directions = shuffle([[2, 0], [-2, 0], [0, 2], [0, -2]], rng);
      let carved = false;
      for (const [dx, dy] of directions) {
        const nextX = x + dx;
        const nextY = y + dy;
        if (nextX <= 0 || nextY <= 0 || nextX >= MAP_SIZE - 1 || nextY >= MAP_SIZE - 1 || grid[nextY][nextX] === 0) {
          continue;
        }
        grid[y + dy / 2][x + dx / 2] = 0;
        grid[nextY][nextX] = 0;
        stack.push([nextX, nextY]);
        carved = true;
        break;
      }
      if (!carved) {
        stack.pop();
      }
    }

    const distances = getDistances(grid);
    const cells = Array.from(distances, ([key, distance]) => {
      const [x, y] = key.split(',').map(Number);
      return { x, y, key, distance };
    });
    cells.sort((a, b) => b.distance - a.distance || a.key.localeCompare(b.key));
    const startKey = keyOf(1, 1);
    const exitCell = cells.find((cell) => cell.key !== startKey) || cells[0];
    const ranked = cells
      .filter((cell) => cell.key !== startKey && cell.key !== exitCell.key)
      .sort((a, b) => b.distance - a.distance || a.key.localeCompare(b.key));
    const selected = [];
    const used = new Set();

    [0.18, 0.42, 0.66].forEach((fraction) => {
      let index = Math.min(ranked.length - 1, Math.floor(ranked.length * fraction));
      while (used.has(ranked[index].key)) {
        index = (index + 1) % ranked.length;
      }
      used.add(ranked[index].key);
      selected.push(ranked[index]);
    });

    return {
      seed,
      size: MAP_SIZE,
      grid,
      start: { x: 1.5, y: 1.5, angle: grid[1][2] === 0 ? 0 : Math.PI / 2 },
      exit: { x: exitCell.x + 0.5, y: exitCell.y + 0.5 },
      crystals: selected.slice(0, CRYSTAL_COUNT).map((cell, id) => ({
        id,
        x: cell.x + 0.5,
        y: cell.y + 0.5,
        collected: false,
      })),
    };
  }

  function isWall(level, x, y) {
    const column = Math.floor(x);
    const row = Math.floor(y);
    return row < 0 || column < 0 || row >= level.size || column >= level.size || level.grid[row][column] === 1;
  }

  function canOccupy(level, x, y, radius = PLAYER_RADIUS) {
    return !isWall(level, x - radius, y - radius)
      && !isWall(level, x + radius, y - radius)
      && !isWall(level, x - radius, y + radius)
      && !isWall(level, x + radius, y + radius);
  }

  function moveWithCollision(level, position, dx, dy) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.1));
    const stepX = dx / steps;
    const stepY = dy / steps;
    let x = position.x;
    let y = position.y;
    for (let index = 0; index < steps; index += 1) {
      if (canOccupy(level, x + stepX, y)) {
        x += stepX;
      }
      if (canOccupy(level, x, y + stepY)) {
        y += stepY;
      }
    }
    return { x, y };
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const minutes = String(Math.floor(total / 60)).padStart(2, '0');
    const remainder = String(total % 60).padStart(2, '0');
    return `${minutes}:${remainder}`;
  }

  const api = { MAP_SIZE, generateLevel, getDistances, isWall, canOccupy, moveWithCollision, formatTime };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const scene = document.getElementById('scene');
  const context = scene.getContext('2d');
  const minimap = document.getElementById('minimap');
  const mapContext = minimap.getContext('2d');
  const ui = {
    crystals: document.getElementById('crystals'),
    timer: document.getElementById('timer'),
    exitState: document.getElementById('exit-state'),
    message: document.getElementById('message'),
    startScreen: document.getElementById('start-screen'),
    startButton: document.getElementById('start-button'),
    startBest: document.getElementById('start-best'),
    pauseScreen: document.getElementById('pause-screen'),
    resumeButton: document.getElementById('resume-button'),
    endScreen: document.getElementById('end-screen'),
    endTime: document.getElementById('end-time'),
    endBest: document.getElementById('end-best'),
    restartButton: document.getElementById('restart-button'),
  };

  let level;
  let player;
  let crystals;
  let status = 'menu';
  let elapsed = 0;
  let lastFrame = 0;
  let messageRemaining = 0;
  let exitHintRemaining = 0;
  let lookPointer = null;
  let lookX = 0;
  const keys = new Set();
  const touch = { forward: false, backward: false, left: false, right: false };

  function randomSeed() {
    return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  }

  function readBest() {
    try {
      const value = Number(window.localStorage.getItem('labyrinthe-3d-best'));
      return Number.isFinite(value) && value > 0 ? value : null;
    } catch {
      return null;
    }
  }

  function writeBest(value) {
    try {
      window.localStorage.setItem('labyrinthe-3d-best', String(value));
    } catch {
      return;
    }
  }

  function updateBestDisplays() {
    const best = readBest();
    ui.startBest.textContent = best === null ? '—' : formatTime(best);
  }

  function collectedCount() {
    return crystals.filter((crystal) => crystal.collected).length;
  }

  function allCollected() {
    return collectedCount() === crystals.length;
  }

  function updateHud() {
    ui.crystals.textContent = `${collectedCount()} / ${crystals.length}`;
    ui.timer.textContent = formatTime(elapsed);
    ui.exitState.textContent = allCollected() ? 'Sortie ouverte' : 'Sortie verrouillée';
    ui.exitState.classList.toggle('open', allCollected());
  }

  function showMessage(text, duration = 2.5) {
    ui.message.textContent = text;
    ui.message.classList.add('visible');
    messageRemaining = duration;
  }

  function hideMessage() {
    ui.message.classList.remove('visible');
    messageRemaining = 0;
  }

  function loadLevel(seed) {
    level = generateLevel(seed);
    player = { ...level.start };
    crystals = level.crystals.map((crystal) => ({ ...crystal }));
    elapsed = 0;
    exitHintRemaining = 0;
    keys.clear();
    hideMessage();
    updateHud();
  }

  function startNewGame() {
    loadLevel(randomSeed());
    status = 'playing';
    ui.startScreen.classList.add('hidden');
    ui.pauseScreen.classList.add('hidden');
    ui.endScreen.classList.add('hidden');
    showMessage('Ramasse les 3 cristaux pour ouvrir la sortie.', 3.5);
  }

  function pauseGame() {
    if (status !== 'playing') {
      return;
    }
    status = 'paused';
    keys.clear();
    ui.pauseScreen.classList.remove('hidden');
  }

  function resumeGame() {
    if (status !== 'paused') {
      return;
    }
    status = 'playing';
    ui.pauseScreen.classList.add('hidden');
  }

  function finishGame() {
    status = 'won';
    keys.clear();
    const previousBest = readBest();
    const best = previousBest === null || elapsed < previousBest ? elapsed : previousBest;
    writeBest(best);
    ui.endTime.textContent = formatTime(elapsed);
    ui.endBest.textContent = formatTime(best);
    ui.endScreen.classList.remove('hidden');
    updateBestDisplays();
  }

  function distanceTo(item) {
    return Math.hypot(player.x - item.x, player.y - item.y);
  }

  function update(dt) {
    elapsed += dt;
    if (messageRemaining > 0) {
      messageRemaining -= dt;
      if (messageRemaining <= 0) {
        hideMessage();
      }
    }
    if (exitHintRemaining > 0) {
      exitHintRemaining -= dt;
    }

    const rotateLeft = keys.has('ArrowLeft') || keys.has('KeyQ') || touch.left;
    const rotateRight = keys.has('ArrowRight') || keys.has('KeyE') || touch.right;
    const rotation = Number(rotateRight) - Number(rotateLeft);
    player.angle += rotation * dt * 2.2;

    const forward = Number(keys.has('KeyW') || keys.has('ArrowUp') || touch.forward)
      - Number(keys.has('KeyS') || keys.has('ArrowDown') || touch.backward);
    const strafe = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    const magnitude = Math.hypot(forward, strafe) || 1;
    const directionX = Math.cos(player.angle);
    const directionY = Math.sin(player.angle);
    const speed = 2.2 * dt;
    const dx = (directionX * forward / magnitude - directionY * strafe / magnitude) * speed;
    const dy = (directionY * forward / magnitude + directionX * strafe / magnitude) * speed;
    const next = moveWithCollision(level, player, dx, dy);
    player.x = next.x;
    player.y = next.y;

    for (const crystal of crystals) {
      if (!crystal.collected && distanceTo(crystal) < 0.42) {
        crystal.collected = true;
        showMessage(allCollected() ? 'Sortie ouverte ! File vers la sortie verte.' : `Cristal ramassé : ${collectedCount()} / ${crystals.length}`);
      }
    }

    if (distanceTo(level.exit) < 0.7) {
      if (allCollected()) {
        finishGame();
      } else if (exitHintRemaining <= 0) {
        showMessage('La sortie est verrouillée : ramasse tous les cristaux.');
        exitHintRemaining = 3;
      }
    }
    updateHud();
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const scale = Math.min(1, 720 / width, 420 / height);
    scene.width = Math.max(1, Math.round(width * scale));
    scene.height = Math.max(1, Math.round(height * scale));
    context.imageSmoothingEnabled = false;
  }

  function drawBackground(width, height) {
    const ceiling = context.createLinearGradient(0, 0, 0, height / 2);
    ceiling.addColorStop(0, '#020617');
    ceiling.addColorStop(1, '#172554');
    context.fillStyle = ceiling;
    context.fillRect(0, 0, width, height / 2);
    const floor = context.createLinearGradient(0, height / 2, 0, height);
    floor.addColorStop(0, '#111c33');
    floor.addColorStop(1, '#020617');
    context.fillStyle = floor;
    context.fillRect(0, height / 2, width, height / 2);
    context.fillStyle = 'rgba(103, 232, 249, 0.12)';
    context.fillRect(0, height / 2 - 1, width, 2);
  }

  function drawWalls(width, height) {
    const zBuffer = new Array(width);
    const directionX = Math.cos(player.angle);
    const directionY = Math.sin(player.angle);
    const planeX = -directionY * 0.66;
    const planeY = directionX * 0.66;

    for (let x = 0; x < width; x += 1) {
      const cameraX = (2 * x) / width - 1;
      const rayX = directionX + planeX * cameraX;
      const rayY = directionY + planeY * cameraX;
      let mapX = Math.floor(player.x);
      let mapY = Math.floor(player.y);
      const deltaX = rayX === 0 ? 1e30 : Math.abs(1 / rayX);
      const deltaY = rayY === 0 ? 1e30 : Math.abs(1 / rayY);
      const stepX = rayX < 0 ? -1 : 1;
      const stepY = rayY < 0 ? -1 : 1;
      let sideX = rayX < 0 ? (player.x - mapX) * deltaX : (mapX + 1 - player.x) * deltaX;
      let sideY = rayY < 0 ? (player.y - mapY) * deltaY : (mapY + 1 - player.y) * deltaY;
      let side = 0;
      let hit = false;
      let guard = 0;

      while (!hit && guard < 64) {
        if (sideX < sideY) {
          sideX += deltaX;
          mapX += stepX;
          side = 0;
        } else {
          sideY += deltaY;
          mapY += stepY;
          side = 1;
        }
        hit = isWall(level, mapX, mapY);
        guard += 1;
      }

      const distance = Math.max(0.0001, side === 0
        ? (mapX - player.x + (1 - stepX) / 2) / rayX
        : (mapY - player.y + (1 - stepY) / 2) / rayY);
      zBuffer[x] = distance;
      const lineHeight = height / distance;
      const drawStart = Math.max(0, Math.floor(height / 2 - lineHeight / 2));
      const drawEnd = Math.min(height - 1, Math.ceil(height / 2 + lineHeight / 2));
      const wallX = side === 0 ? player.y + distance * rayY : player.x + distance * rayX;
      const fraction = wallX - Math.floor(wallX);
      const texture = 0.72 + 0.28 * Math.abs(Math.sin((fraction * 4 + mapX * 0.13 + mapY * 0.17) * Math.PI));
      const light = Math.max(0.08, 1.1 / (distance + 0.35));
      const hue = 210 + ((mapX * 9 + mapY * 5) % 20);
      const lightness = Math.min(38, (8 + light * 25) * texture * (side === 1 ? 0.72 : 1));
      context.fillStyle = `hsl(${hue}, 42%, ${lightness}%)`;
      context.fillRect(x, drawStart, 1, Math.max(1, drawEnd - drawStart));
    }
    return zBuffer;
  }

  function drawExitSprite(sprite, zBuffer, width, height) {
    const projection = Math.abs(height / sprite.depth);
    const spriteHeight = projection * 0.9;
    const spriteWidth = spriteHeight * 0.52;
    const centerY = height / 2 + Math.sin(elapsed * 2 + sprite.x) * height * 0.008;
    const left = sprite.screenX - spriteWidth / 2;
    const top = centerY - spriteHeight / 2;
    const active = allCollected();
    const start = Math.max(0, Math.floor(left));
    const end = Math.min(width - 1, Math.ceil(left + spriteWidth));

    for (let x = start; x <= end; x += 1) {
      if (sprite.depth >= zBuffer[x]) {
        continue;
      }
      const ratio = (x - left) / spriteWidth;
      if (ratio < 0 || ratio > 1) {
        continue;
      }
      const edge = Math.min(ratio, 1 - ratio);
      const alpha = 0.25 + Math.max(0, 0.75 - edge * 4);
      context.fillStyle = active ? `rgba(74, 222, 128, ${alpha})` : `rgba(148, 163, 184, ${alpha})`;
      context.fillRect(x, top, 1, spriteHeight);
      if (ratio > 0.22 && ratio < 0.78) {
        context.fillStyle = active ? 'rgba(220, 255, 230, 0.65)' : 'rgba(203, 213, 225, 0.25)';
        context.fillRect(x, top + spriteHeight * 0.16, 1, spriteHeight * 0.68);
      }
    }
  }

  function drawCrystalSprite(sprite, zBuffer, width, height) {
    const projection = Math.abs(height / sprite.depth);
    const size = projection * 0.38;
    const halfHeight = size * 0.55;
    const halfWidth = size * 0.32;
    const centerY = height / 2 - size * 0.12 + Math.sin(elapsed * 3 + sprite.id) * height * 0.012;
    const start = Math.max(0, Math.floor(sprite.screenX - halfWidth * 1.8));
    const end = Math.min(width - 1, Math.ceil(sprite.screenX + halfWidth * 1.8));

    for (let x = start; x <= end; x += 1) {
      if (sprite.depth >= zBuffer[x]) {
        continue;
      }
      const distance = Math.abs(x - sprite.screenX);
      if (distance <= halfWidth * 1.8) {
        context.fillStyle = 'rgba(251, 191, 36, 0.12)';
        context.fillRect(x, centerY - halfHeight * 1.4, 1, halfHeight * 2.8);
      }
      if (distance > halfWidth) {
        continue;
      }
      const ratio = distance / halfWidth;
      const lineHeight = halfHeight * 2 * (1 - ratio);
      context.fillStyle = ratio < 0.35 ? '#fef3c7' : '#fbbf24';
      context.fillRect(x, centerY - lineHeight / 2, 1, lineHeight);
    }
  }

  function drawSprites(zBuffer, width, height) {
    const directionX = Math.cos(player.angle);
    const directionY = Math.sin(player.angle);
    const planeX = -directionY * 0.66;
    const planeY = directionX * 0.66;
    const inverseDeterminant = 1 / (planeX * directionY - directionX * planeY);
    const sprites = [
      ...crystals.filter((crystal) => !crystal.collected).map((crystal) => ({ ...crystal, type: 'crystal' })),
      { ...level.exit, type: 'exit' },
    ];
    const projected = sprites.map((sprite) => {
      const relativeX = sprite.x - player.x;
      const relativeY = sprite.y - player.y;
      const depth = inverseDeterminant * (-planeY * relativeX + planeX * relativeY);
      const transverse = inverseDeterminant * (directionY * relativeX - directionX * relativeY);
      return { ...sprite, depth, screenX: (width / 2) * (1 + transverse / depth) };
    }).filter((sprite) => sprite.depth > 0.1).sort((a, b) => b.depth - a.depth);

    for (const sprite of projected) {
      if (sprite.type === 'exit') {
        drawExitSprite(sprite, zBuffer, width, height);
      } else {
        drawCrystalSprite(sprite, zBuffer, width, height);
      }
    }
  }

  function drawMinimap() {
    const size = minimap.width;
    const cell = size / level.size;
    mapContext.clearRect(0, 0, size, size);
    mapContext.fillStyle = '#020617';
    mapContext.fillRect(0, 0, size, size);

    for (let y = 0; y < level.size; y += 1) {
      for (let x = 0; x < level.size; x += 1) {
        mapContext.fillStyle = level.grid[y][x] === 1 ? '#334155' : '#0f172a';
        mapContext.fillRect(x * cell, y * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }

    for (const crystal of crystals) {
      if (crystal.collected) {
        continue;
      }
      mapContext.fillStyle = '#fbbf24';
      mapContext.beginPath();
      mapContext.arc((crystal.x) * cell, (crystal.y) * cell, Math.max(2, cell * 0.22), 0, Math.PI * 2);
      mapContext.fill();
    }

    mapContext.fillStyle = allCollected() ? '#4ade80' : '#64748b';
    mapContext.fillRect((level.exit.x - 0.28) * cell, (level.exit.y - 0.28) * cell, cell * 0.56, cell * 0.56);

    mapContext.save();
    mapContext.translate(player.x * cell, player.y * cell);
    mapContext.rotate(player.angle);
    mapContext.fillStyle = '#f8fafc';
    mapContext.beginPath();
    mapContext.moveTo(cell * 0.48, 0);
    mapContext.lineTo(-cell * 0.3, cell * 0.3);
    mapContext.lineTo(-cell * 0.3, -cell * 0.3);
    mapContext.closePath();
    mapContext.fill();
    mapContext.restore();
  }

  function render() {
    const width = scene.width;
    const height = scene.height;
    drawBackground(width, height);
    const zBuffer = drawWalls(width, height);
    drawSprites(zBuffer, width, height);
    drawMinimap();
    updateHud();
  }

  function frame(timestamp) {
    const dt = lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.05) : 0;
    lastFrame = timestamp;
    if (status === 'playing') {
      update(dt);
    }
    render();
    window.requestAnimationFrame(frame);
  }

  ui.startButton.addEventListener('click', startNewGame);
  ui.restartButton.addEventListener('click', startNewGame);
  ui.resumeButton.addEventListener('click', resumeGame);

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === 'KeyP') {
      if (status === 'playing') {
        pauseGame();
      } else if (status === 'paused') {
        resumeGame();
      }
      return;
    }
    if (event.code === 'Escape' && status === 'playing') {
      pauseGame();
      return;
    }
    if (status === 'playing') {
      keys.add(event.code);
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => {
    keys.clear();
    pauseGame();
  });
  window.addEventListener('resize', resize);

  scene.addEventListener('pointerdown', (event) => {
    if (status !== 'playing') {
      return;
    }
    lookPointer = event.pointerId;
    lookX = event.clientX;
    scene.setPointerCapture(event.pointerId);
  });
  scene.addEventListener('pointermove', (event) => {
    if (event.pointerId !== lookPointer || status !== 'playing') {
      return;
    }
    player.angle += (event.clientX - lookX) * 0.005;
    lookX = event.clientX;
  });
  const releaseLook = (event) => {
    if (event.pointerId === lookPointer) {
      lookPointer = null;
    }
  };
  scene.addEventListener('pointerup', releaseLook);
  scene.addEventListener('pointercancel', releaseLook);

  document.querySelectorAll('[data-action]').forEach((button) => {
    const action = button.dataset.action;
    const release = () => {
      touch[action] = false;
      button.classList.remove('active');
    };
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      touch[action] = true;
      button.classList.add('active');
      button.setPointerCapture(event.pointerId);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => button.addEventListener(type, release));
  });

  loadLevel(7);
  updateBestDisplays();
  resize();
  window.requestAnimationFrame(frame);
})();
