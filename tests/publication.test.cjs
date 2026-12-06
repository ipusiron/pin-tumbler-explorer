'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const core = require('../core.js');

test('published README examples reproduce the stated junctions and alignment counts in both languages', () => {
  for (const name of ['README.md', 'README.en.md']) {
    const examples = [...read(name).matchAll(/\|[^\n]*`(\[[\d, ]+\])`[^\n]*`(\[[\d, ]+\])`[^\n]*`?(\d)\/5`?[^\n]*\|/g)];
    assert.equal(examples.length, 3, name);
    for (const [, key, junctions, count] of examples) {
      const result = core.sample(JSON.parse(key), 1);
      assert.deepEqual(result.pins.map(pin => pin.boundary), JSON.parse(junctions), name + ': ' + key);
      assert.equal(result.alignedCount, Number(count));
    }
  }
});

test('README metadata and both language editions reference the published project and complete screenshots', () => {
  const ja = read('README.md'), en = read('README.en.md');
  for (const [field, value] of Object.entries({id: 'day133', slug: 'pin-tumbler-explorer', repo_url: 'https://github.com/ipusiron/pin-tumbler-explorer', demo_url: 'https://ipusiron.github.io/pin-tumbler-explorer/'})) {
    assert.match(ja, new RegExp('^' + field + ': *["\']?' + value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '["\']? *$', 'm'));
  }
  assert.deepEqual([...ja.matchAll(/^(#{2,6}) /gm)].map(m => m[1]), [...en.matchAll(/^(#{2,6}) /gm)].map(m => m[1]));
  for (const [name, source] of [['README.md', ja], ['README.en.md', en]]) {
    const images = [...source.matchAll(/!\[[^\]]*\]\((assets\/[^)]+)\)/g)];
    assert.equal(images.length, 2, name);
    for (const [, file] of images) {
      const bytes = fs.readFileSync(path.join(root, file));
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', file);
      assert.ok(bytes.length > 10000, file);
    }
  }
});

test('all learning and quiz destinations exist in both rendered language editions', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  for (const lang of ['ja', 'en']) {
    const html = context.PinContent.learning(lang);
    const cards = [...html.matchAll(/id="(theory-\d+)"/g)].map(m => m[1]);
    assert.equal(cards.length, 9);
    assert.equal((html.match(/class="quiz-feedback"/g) || []).length, 5);
    for (const [, id] of html.matchAll(/href="#(theory-\d+)"/g)) assert.ok(cards.includes(id), id);
  }
});

test('the standalone page has local assets and a restrictive CSP without inline executable content', () => {
  const html = read('index.html');
  assert.match(html, /default-src 'none'/);
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(html, /unsafe-inline|unsafe-eval|\son[a-z]+\s*=/i);
  for (const [, file] of html.matchAll(/(?:src|href)="([^"#:]+\.(?:js|css|svg))"/g)) assert.ok(fs.existsSync(path.join(root, file)), file);
  assert.match(read('app.js'), /href="https:\/\/github\.com\/ipusiron\/pin-tumbler-explorer" target="_blank" rel="noopener noreferrer"/);
});
