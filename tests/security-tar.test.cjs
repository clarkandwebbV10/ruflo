const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const tar = require('tar');

test('tar package is at the reviewed compatible security floor', async () => {
  const entry = require.resolve('tar');
  let dir = path.dirname(entry);
  for (;;) {
    try {
      const p = JSON.parse(await fs.readFile(path.join(dir, 'package.json'), 'utf8'));
      if (p.name === 'tar') {
        assert.equal(p.version, '7.5.24');
        return;
      }
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
    const parent = path.dirname(dir);
    assert.notEqual(parent, dir, 'tar manifest not found');
    dir = parent;
  }
});

test('normal archive creation, listing and extraction remain compatible', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mc2-tar-'));
  try {
    const src = path.join(dir, 'src');
    const dest = path.join(dir, 'dest');
    const archive = path.join(dir, 'fixture.tar');
    await fs.mkdir(src);
    await fs.mkdir(dest);
    await fs.writeFile(path.join(src, 'fixture.txt'), 'MC2 benign fixture\n');
    await tar.c({ cwd: src, file: archive }, ['fixture.txt']);
    const names = [];
    await tar.t({ file: archive, onentry: entry => names.push(entry.path) });
    assert.deepEqual(names, ['fixture.txt']);
    await tar.x({ file: archive, cwd: dest, strict: true });
    assert.equal(await fs.readFile(path.join(dest, 'fixture.txt'), 'utf8'), 'MC2 benign fixture\n');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
