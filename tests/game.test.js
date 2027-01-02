const test = require('node:test');
const assert = require('node:assert/strict');
const {
  generateLevel,
  getDistances,
  isWall,
  canOccupy,
  moveWithCollision,
  formatTime,
} = require('../game.js');

test('génère des labyrinthes fermés, connexes et jouables', () => {
  for (let seed = 1; seed <= 25; seed += 1) {
    const level = generateLevel(seed);
    assert.equal(level.size, 15);
    assert.equal(level.crystals.length, 3);

    for (let index = 0; index < level.size; index += 1) {
      assert.equal(level.grid[0][index], 1);
      assert.equal(level.grid[level.size - 1][index], 1);
      assert.equal(level.grid[index][0], 1);
      assert.equal(level.grid[index][level.size - 1], 1);
    }

    let openCells = 0;
    for (const row of level.grid) {
      for (const cell of row) {
        if (cell === 0) {
          openCells += 1;
        }
      }
    }
    assert.equal(getDistances(level.grid).size, openCells);

    const items = [...level.crystals, level.exit];
    assert.equal(new Set(items.map((item) => `${item.x},${item.y}`)).size, 4);
    for (const item of items) {
      assert.equal(level.grid[Math.floor(item.y)][Math.floor(item.x)], 0);
      assert.equal(isWall(level, item.x, item.y), false);
    }
  }
});

test('empêche de traverser les murs, même avec un grand déplacement', () => {
  const level = {
    size: 5,
    grid: [
      [1, 1, 1, 1, 1],
      [1, 0, 1, 0, 1],
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
    ],
  };
  const start = { x: 1.5, y: 1.5 };
  assert.equal(canOccupy(level, start.x, start.y), true);
  assert.equal(canOccupy(level, 2.5, 1.5), false);

  const horizontal = moveWithCollision(level, start, 4, 0);
  assert.ok(horizontal.x < 2);
  assert.equal(horizontal.y, start.y);

  const vertical = moveWithCollision(level, start, 0, 4);
  assert.equal(vertical.x, start.x);
  assert.ok(vertical.y < 2);
});

test('formate le temps du jeu', () => {
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(65.9), '01:05');
  assert.equal(formatTime(-4), '00:00');
});
