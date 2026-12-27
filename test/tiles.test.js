const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, '..', 'src', 'tiles');
const RK = require('../src/engine.js');

// The pictures are edited by hand, so a wrong name or format has to be noticed
// before a build shows tiles without a number.
test('every tile has its picture: a PNG with the proportions of a tile', () => {
  const names = ['joker', 'joker-on-table', 'joker-blank'];
  for (const c of RK.COLOR_NAMES) {
    names.push(`${c}-blank`);
    for (let v = 1; v <= 13; v++) names.push(`${c}-${String(v).padStart(2, '0')}`);
  }
  for (const n of names) {
    const b = fs.readFileSync(path.join(dir, `${n}.png`));
    assert.strictEqual(b.toString('latin1', 1, 4), 'PNG', `${n}.png is a PNG`);
    const ratio = b.readUInt32BE(16) / b.readUInt32BE(20);
    assert.ok(Math.abs(ratio - 360 / 485) < 0.03, `${n}.png has the proportions of a tile (360 × 485)`);
  }
});
