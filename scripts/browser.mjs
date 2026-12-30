import assert from 'node:assert/strict';
import { testDataview } from './dataview.mjs';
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
  // Reproduce Obsidian's shared hover rule for file and folder rows.
  await page.setContent(`<body class="theme-dark" style="--color-accent: hsl(var(--accent-h), var(--accent-s), var(--accent-l))">
    <input id="task" type="checkbox" checked><span id="tag" style="color:var(--tag-color-hover)">Tag</span>
    <div class="nav-folder">
      <div class="tree-item-self is-clickable nav-folder-title">Folder</div>
      <div class="tree-item-self is-clickable nav-file-title">File</div>
    </div></body>`);
  await page.addStyleTag({ content: 'body:not(.is-grabbing) .tree-item-self.is-clickable:hover { color: var(--nav-item-color-hover); }' });
  await page.addStyleTag({ path: 'theme.css' });
  const folder = '.nav-folder-title';
  await page.locator('.nav-file-title').hover();
  const colors = ['accent', 'red', 'orange', 'yellow', 'lime', 'green', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'pink', 'gray'];
  for (const theme of ['theme-dark', 'theme-light']) {
    await page.evaluate(name => { document.body.className = name; }, theme);
    await page.locator('.nav-file-title').hover();
    const expectedFile = await style('.nav-file-title', 'color');
    for (const preset of [...colors, 'none']) {
      await page.evaluate(name => { document.body.className = name; }, theme + ' folder-titles-' + preset);
      assert.equal(await style('.nav-file-title', 'color'), expectedFile);
      const normal = await style(folder, 'color');
      await page.locator(folder).hover();
      const hovered = await style(folder, 'color');
      if (preset === 'none') {
        assert.equal(hovered, normal);
      } else {
        if (preset === 'accent') {
          for (const intensity of [0, 30, 15]) {
            await page.evaluate(value => document.body.style.setProperty('--lumines-hover-intensity', value), intensity);
            const adjusted = await style(folder, 'color');
            if (intensity === 0) assert.equal(adjusted, normal);
            if (intensity === 15) assert.equal(adjusted, hovered);
            if (intensity === 30) assert.notEqual(adjusted, hovered);
            assert.equal(adjusted, await style('#tag', 'color'));
            for (const prop of ['--link-color-hover', '--link-external-color-hover', '--checkbox-color-hover']) {
              assert.equal(await style('body', prop), await style('body', '--tag-color-hover'));
            }
          }
          await page.evaluate(() => document.body.style.removeProperty('--lumines-hover-intensity'));
        }
        const channels = hovered.match(/\d+/g).map(Number);
        const base = normal.match(/\d+/g).map(Number);
        assert.ok(channels.every((value, i) => theme === 'theme-dark' ? value >= base[i] : value <= base[i]) && hovered !== normal, theme + ' ' + preset);
        assert.notEqual(hovered, 'rgb(255, 255, 255)');
        if (preset === 'accent' || preset === 'indigo') {
          assert.equal(hovered, await style('#tag', 'color'));
        }
        if (preset === 'accent' || preset === 'red') {
          await page.locator('#task').evaluate((el, key) => { el.dataset.task = key; }, preset === 'red' ? '-' : 'x');
          await page.locator('#task').hover();
          assert.equal(await style('#task', 'backgroundColor', '::after'), hovered);
        }
      }
      await page.locator('.nav-file-title').hover();
      assert.equal(await style(folder, 'color'), normal);
    }
  }

  // Match Obsidian's title row gap and keep the icon aligned with the content.
  await page.setContent('<div class="callout" style="--size-4-2:8px;font-size:20px"><div class="callout-title"></div></div>');
  await page.addStyleTag({ content: '.callout-title { display: flex; gap: var(--size-4-2); }' });
  await page.addStyleTag({ path: 'theme.css' });
  assert.equal(await style('.callout-title', 'rowGap'), '8px');
  assert.equal(await style('.callout-title', 'columnGap'), '14px');

  // Style Settings offsets nested indicators outside the label by default.
  await page.setContent(`
    <div class="style-settings-heading" data-level="0"></div>
    <div class="style-settings-container">
      <div class="style-settings-heading is-collapsed" data-level="2">
        <div class="setting-item-name" style="overflow:hidden">
          <span class="style-settings-collapse-indicator"><svg></svg></span>Section
        </div>
      </div>
    </div>`);
  await page.addStyleTag({ path: 'theme.css' });
  await page.addStyleTag({ content: `
    .style-settings-heading[data-level="0"] + .style-settings-container
    .style-settings-collapse-indicator { margin-left: -17px; }
    .style-settings-collapse-indicator > svg { width: 9px; height: 9px; }
  ` });
  const arrow = '.style-settings-collapse-indicator';
  assert.equal(await style(arrow + ' > svg', 'display'), 'none');
  const box = await page.locator(arrow).boundingBox();
  assert.ok(box.x >= (await page.locator('.setting-item-name').boundingBox()).x);
  assert.equal(box.width, 14);
  assert.match(await style(arrow, 'maskImage'), /icon-tabler-chevron-right/);
  await page.locator('.is-collapsed').evaluate(el => el.classList.remove('is-collapsed'));
  assert.match(await style(arrow, 'maskImage'), /icon-tabler-chevron-down/);
  await testDataview(page);
  console.log('Browser regression checks passed on ' + channel);
} finally {
  await browser.close();
}
