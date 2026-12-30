import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const channel = process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : 'chrome');
const browser = await chromium.launch({ channel });
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  const property = (key, type) => `<div class="metadata-property" data-property-key="${key}">
    <span class="metadata-property-icon"><svg id="${key}" stroke="red" class="svg-icon lucide-${type}"></svg></span>
  </div>`;
  await page.setContent(`<body class="theme-dark" style="--interactive-accent: blue">
    <ul><li data-task="C"><input checked type="checkbox" id="parent">
      <ul><li data-task="0"><p><input checked type="checkbox" id="child"></p></li>
      <li data-task="x"><input checked type="checkbox" id="done"></li></ul></li></ul>
    <input type="checkbox" checked id="native">
    <label><input type="checkbox" checked id="live" data-task="0"></label>
    ${property('unknown', 'plugin')}${property('other', 'text')}${property('user', 'plugin')}
    <div class="mobile-navbar-actions" style="display:flex"><span></span></div>
    <span class="image-embed" src="note.png"></span><span class="video-embed" src="a.mp4"></span>
    <div class="tree-item-self is-clickable nav-file-title tappable" tabindex="0"></div>
    <div class="search-empty-state">No results</div>
    <div class="markdown-rendered"><ul id="outside"></ul><div class="callout-content"><ul id="inside"></ul></div></div>
  </body>`);
  await page.addStyleTag({ path: 'theme.css' });
  const style = (selector, prop, pseudo = null) => page.locator(selector).evaluate(
    (el, [key, part]) => key.startsWith('--') ? getComputedStyle(el, part).getPropertyValue(key) : getComputedStyle(el, part)[key], [prop, pseudo]);
  const mask = id => style('#' + id, 'maskImage', '::after');
  assert.match(await mask('child'), /^url/);
  assert.equal(await mask('child'), await mask('live'));
  assert.notEqual(await mask('parent'), await mask('child'));
  assert.equal(await mask('done'), await mask('native'));
  assert.equal(await style('#unknown', 'stroke'), 'rgb(255, 0, 0)');
  assert.equal(await style('#unknown', 'backgroundColor'), 'rgba(0, 0, 0, 0)');
  for (const id of ['other', 'user']) {
    assert.match(await style('#' + id, 'maskImage'), /^url/);
    assert.equal(await style('#' + id, 'stroke'), 'none');
  }
  assert.equal(await style('#inside', 'marginBottom'), '0px');
  assert.notEqual(await style('#outside', 'marginBottom'), '0px');
  assert.equal(await style('.image-embed', 'content', '::after'), '"note.png"');
  assert.equal(await style('body', '--lumines-layout-spacing'), '24px');
  await page.evaluate(() => {
    document.body.classList.add('is-mobile', 'hide-media-captions');
    const names = ['back', 'forward', 'quick-switcher', 'new-tab', 'tabs', 'menu'];
    names.forEach((name, i) => {
      const button = document.createElement('div');
      button.className = 'mobile-navbar-action mobile-navbar-action-' + name;
      document.querySelector('.mobile-navbar-actions').append(button);
      document.body.classList.add('order-navbar-button-nth-child-' + (i + 1) + '-' + (6 - i));
    });
  });
  assert.equal(await style('body', '--lumines-layout-spacing'), '');
  for (const sel of ['.image-embed', '.video-embed']) {
    assert.equal(await style(sel, 'display', '::after'), 'none');
  }
  assert.deepEqual(await page.locator('.mobile-navbar-action').evaluateAll(
    els => els.map(el => Number(getComputedStyle(el).order))), [6, 5, 4, 3, 2, 1]);
  await page.locator('.nav-file-title').focus();
  assert.equal(await style('.nav-file-title', 'outlineStyle'), 'solid');
  assert.ok(await page.locator('.search-empty-state').isVisible());
  console.log('Browser regression checks passed on ' + channel);
} finally {
  await browser.close();
}
