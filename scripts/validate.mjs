import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOMParser } from '@xmldom/xmldom';
import { parse } from 'yaml';

const read = path => readFileSync(path, 'utf8');
const css = read('theme.css');
const docs = read('metadata-icons.md');
const readme = read('README.md');
const code = value => String.fromCharCode(96) + value + String.fromCharCode(96);

function unique(values, name) {
  assert.ok(values.length, 'Missing ' + name);
  const seen = new Set();
  for (const value of values) {
    assert.ok(value && !seen.has(value), 'Missing or duplicate ' + name + ' ' + value);
    seen.add(value);
  }
}

assert.doesNotMatch(css, /\{\{(?:version|minAppVersion)\}\}/);
const blocks = [...css.matchAll(/\/\* @settings([\s\S]*?)\*\//g)];
assert.equal(blocks.length, 1);
const settings = parse(blocks[0][1]).settings.filter(item => item.type !== 'heading');
assert.ok(readme.includes('Style Settings provides ' + settings.length + ' controls'));
unique(settings.map(item => item.id), 'setting');
for (const item of settings) {
  assert.ok(item.title && item['title.ru'], item.id);
  if (item.type === 'class-select') {
    const values = item.options.map(option => option.value);
    unique(values, item.id);
    assert.ok(values.includes(item.default), item.id);
    for (const value of values) {
      if (value !== 'none') assert.ok(css.includes('.' + value), value);
    }
  } else {
    const prefix = item.type === 'class-toggle' ? '.' : '--';
    assert.ok(css.includes(prefix + item.id), item.id);
  }
}

const keys = [...css.matchAll(/\.metadata-property\[data-property-key="([\w-]+)"\]/g)].map(m => m[1]);
unique(keys, 'property key');
for (const key of keys) assert.ok(docs.includes(code(key)), key);
assert.ok(docs.includes('defines ' + keys.length + ' property keys'));

const tasks = [...read('src/editor/_checkboxes.scss').matchAll(/"(.)": \("([^"]+)", "([^"]+)"\)/g)];
unique(tasks.map(m => m[1]), 'task');
for (const [, symbol, color, icon] of tasks) {
  const title = color[0].toUpperCase() + color.slice(1);
  assert.ok(readme.includes('<code>[' + symbol + ']</code></td><td><code>' + icon + '</code></td><td>' + title + '</td>'), symbol);
}
assert.ok(readme.includes(tasks.length + ' custom states'));
const parser = new DOMParser({ onError(level, message) { throw new Error(message); } });
const icons = [...css.matchAll(/url\("data:image\/svg\+xml,([^"]+)"\)/g)];
assert.ok(icons.length);
assert.equal(icons.length, css.match(/data:image\/svg\+xml,/g).length);
for (const [, data] of icons) {
  const svg = parser.parseFromString(decodeURIComponent(data), 'image/svg+xml');
  assert.equal(svg.documentElement.localName, 'svg');
}
const fonts = [...css.matchAll(/;base64,([^"]+)"\)/g)];
assert.ok(fonts.length);
assert.equal(fonts.length, css.match(/;base64,/g).length);
for (const [, data] of fonts) assert.equal(Buffer.from(data, 'base64').toString('ascii', 0, 4), 'wOF2');
console.log({ settings: settings.length, keys: keys.length, tasks: tasks.length, icons: icons.length, fonts: fonts.length });
