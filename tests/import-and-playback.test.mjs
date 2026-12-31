import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioEngine } from '../js/audio-engine.js';
import { extractDroppedFiles } from '../js/file-drop.js';

test('a stopped preview cannot silence the next preview', () => {
  const engine = new AudioEngine();
  engine.ensureContext = () => ({
    createBufferSource: () => ({
      connect() {}, start() {}, stop() {}, disconnect() {},
    }),
  });
  const button = () => ({ setAttribute() {} });
  engine.previewBuffer({}, button());
  const staleEnd = engine.auditionSource.onended;
  const second = button();
  engine.previewBuffer({}, second);
  staleEnd();
  assert.equal(engine.activeAuditionBtn, second);
  engine.auditionSource.onended();
  assert.equal(engine.activeAuditionBtn, null);
});

test('drop captures all handles before async folder traversal revokes access', async () => {
  let readable = true;
  const entry = name => ({
    isFile: true,
    file: resolve => queueMicrotask(() => resolve({ name })),
  });
  const batches = [[entry('one.wav')], [entry('two.wav')], []];
  const folder = {
    isDirectory: true,
    createReader: () => ({ readEntries: resolve => queueMicrotask(() => resolve(batches.shift())) }),
  };
  const items = [folder, entry('three.wav'), null].map(handle => ({
    kind: 'file',
    webkitGetAsEntry: () => readable ? handle : null,
    getAsFile: () => readable && !handle ? { name: 'four.wav' } : null,
  }));
  const files = extractDroppedFiles({ items });
  readable = false;
  assert.deepEqual((await files).map(file => file.name),
    ['one.wav', 'two.wav', 'three.wav', 'four.wav']);
});

test('drop supports browsers with only a FileList', async () => {
  const files = [{ name: 'mix.wav' }, { name: 'render.wav' }];
  assert.deepEqual(await extractDroppedFiles({ files }), files);
});
