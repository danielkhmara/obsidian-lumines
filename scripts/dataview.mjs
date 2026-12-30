import assert from 'node:assert/strict';

export async function testDataview(page) {
  const cases = {
    metrics: [['Item', 'Details'], ['Pending Files', '0'], ['Next ID', '0000-0000-0006-4228']],
    brain: [['Brain Dump', 'From'], ['Начать вести учет вкладов каждого', '2026-08-23']],
    notes: [['Item', 'Date'], ['<a class="internal-link">Список всех существующих Minecraft-плагинов</a>', 'December 30, 2026']],
    tasks: [['Task', 'Priority', 'Status'], ['Prepare the report', 'Medium', 'Done']],
    compact: [['ID', 'Priority', 'Day', 'Status'], ['23', 'Medium', 'Tue', 'Done']],
    knowledge: [['Title', 'Keywords', 'Priority', 'Link'], ['Данные от Автошкола-Контроль аккаунта', 'Credentials, Password, Driving License', 'Low', 'View']],
    links: [['Title', 'Keywords', 'Priority', 'Link'], ['YouTube Видео Охота за тишиной', 'YouTube, Video, Digital Detox, Dopamine, Productivity', 'Low', 'View']],
    journal: [['Date', 'Woke Up', 'Shower Time', 'Reading', 'Exercise', 'Total'], ['December 29, 2026', '12:04 PM', '18m 35.02s', '10m', '60m', '88m']],
    watch: [['Cover', 'Title', 'Year'], ['<img alt="Cover" src="data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'800\' height=\'1200\'%3E%3Crect width=\'800\' height=\'1200\' fill=\'teal\'/%3E%3C/svg%3E">', 'The Wolf of Wall Street', '2013']],
    tags: [['Tags', 'Date'], ['<ul class="dataview-result-list-ul"><li><a class="tag">#project/very-long-unbroken-tag-name-for-testing</a></li></ul>', 'December 30, 2026']],
    long: [['A very long heading that should truncate', 'From'], ['<a class="external-link">' + 'a'.repeat(90) + '</a>', '2026-08-23']]
  };
  for (const [id, label, value] of [['movies', 'Keywords', 'Biography, Comedy, Crime, Drama'], ['library', 'Author', 'Matthew Syed']]) {
    cases[id] = [['Cover', 'Title', label], [cases.watch[1][0], 'The Wolf of Wall Street', value]];
  }
  const cells = (tag, values) => values.map(value => '<' + tag + '>' + value + '</' + tag + '>').join('');
  const tables = Object.entries(cases).map(([name, [head, ...rows]], i) => `
    <div id="${name}" class="block-language-dataview${i % 2 ? 'js' : ''}">
      <table class="dataview table-view-table">
        <thead><tr>${cells('th', head)}</tr></thead>
        <tbody>${rows.map(row => '<tr>' + cells('td', row) + '</tr>').join('')}</tbody>
      </table>
    </div>`).join('');
  await page.setContent(`<body class="theme-dark"><main class="markdown-rendered">${tables}</main></body>`);
  await page.addStyleTag({ content: `
    body { font: 16px Excalifont, sans-serif; background: #191919; color: white; --radius-m: 10px; }
    main > div { margin-bottom: 12px; }
    th { text-align: left; }
    a { color: #b192ff; }
  ` });
  await page.addStyleTag({ path: 'theme.css' });
  await page.evaluate(() => document.fonts.ready);
  for (const width of [350, 300, 420, 760]) {
    await page.locator('main').evaluate((main, size) => {
      main.style.width = size + 'px';
      document.body.classList.toggle('is-mobile', size <= 350);
    }, width);
    const sizes = await page.locator('main > div').evaluateAll(blocks => blocks.map(block => ({
      name: block.id, overflow: block.scrollWidth - block.clientWidth,
      widths: [...block.querySelectorAll('th')].map(cell => cell.offsetWidth)
    })));
    for (const { name, overflow, widths } of sizes) {
      const details = name + ' at ' + width + 'px: ' + widths.join(', ');
      if (['journal', 'knowledge', 'links'].includes(name) && width <= 420) assert.ok(overflow > 0, details);
      else if (['library', 'movies'].includes(name) && width === 300) assert.ok(overflow > 0, details);
      else assert.equal(overflow, 0, details);
      if (name === 'brain') assert.ok(widths[0] > widths[1], details);
      if (['library', 'movies', 'watch'].includes(name)) assert.ok(widths[1] >= 120, details);
      if (['knowledge', 'links'].includes(name)) {
        assert.ok(widths[0] >= 180 && widths[1] >= 180, details);
      }
      if (overflow > 0) {
        const reachable = await page.locator('#' + name).evaluate(block => {
          block.scrollLeft = block.scrollWidth;
          const right = block.querySelector('thead th:last-child').getBoundingClientRect().right;
          block.scrollLeft = 0;
          return getComputedStyle(block).overflowX === 'auto' &&
            right <= block.getBoundingClientRect().right + 1;
        });
        assert.ok(reachable, details);
      }
    }
    const cover = await page.locator('#watch img').boundingBox();
    const limit = width <= 420 ? Math.min(96, Math.max(80, width * 0.26)) : 112;
    assert.ok(Math.abs(cover.width - limit) < 1 && cover.height <= limit * 1.5 + 1);
    assert.ok(Math.abs(cover.height / cover.width - 1.5) < 0.02);
    assert.ok(await page.locator('#long th').first().evaluate(cell =>
      getComputedStyle(cell).whiteSpace === 'nowrap' && getComputedStyle(cell).textOverflow === 'ellipsis'));
    assert.ok(await page.locator('td').evaluateAll(cells =>
      cells.every(cell => cell.scrollWidth <= cell.clientWidth + 1)));
    assert.ok(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth));
  }

  // Exercise group labels, missing covers and horizontal scrolling at larger text sizes.
  await page.evaluate(() => {
    document.querySelector('#library tbody').insertAdjacentHTML('beforeend',
      '<tr><td>—</td><td>Missing cover</td><td>Author</td></tr>');
    document.querySelector('#links tbody').insertAdjacentHTML('afterbegin',
      '<tr><td colspan="4">In progress (2)</td></tr>');

    document.querySelector('main').style.width = '300px';
    document.body.style.fontSize = '20px';
  });
  for (const id of ['links', 'journal', 'library', 'knowledge']) {
    const readable = await page.locator('#' + id).evaluate(block => {
      block.scrollLeft = block.scrollWidth;
      const last = block.querySelector('thead th:last-child').getBoundingClientRect();
      return block.scrollLeft > 0 && last.right <= block.getBoundingClientRect().right + 1 &&
        [...block.querySelectorAll('td')].every(cell => cell.scrollWidth <= cell.clientWidth + 1);
    });
    assert.ok(readable, id + ' with large text');
  }

  // A sticky column should have no visible boundary until it actually sticks.
  const states = await page.locator('#links').evaluate(async block => {
    const pane = block.parentElement;
    const header = block.querySelector('th');
    const cell = block.querySelector('tbody tr:last-child td');
    const group = block.querySelector('[colspan]');
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    async function measure() {
      await frame();
      await frame();
      const bounds = block.getBoundingClientRect();
      const fixed = [header, cell].every(el => Math.abs(el.getBoundingClientRect().left - bounds.left) < 1);
      const divider = [header, cell].map(el => {
        const line = getComputedStyle(el, '::after');
        if (line.content === 'none' || line.opacity === '0') return false;
        return line.backgroundColor === getComputedStyle(header).borderBottomColor ? true : 'wrong color';
      });
      return { fixed, divider, overflow: block.scrollWidth > block.clientWidth };
    }
    block.scrollLeft = 0;
    const widths = () => [...pane.querySelectorAll('#metrics th, #brain th, #tasks th')].map(th => th.offsetWidth);
    const before = widths();
    document.body.classList.add('lumines-pin-dataview-column');
    const after = widths();
    const start = await measure();
    block.scrollLeft = block.scrollWidth;
    const end = await measure();
    const groupMoves = group.getBoundingClientRect().left < block.getBoundingClientRect().left;
    const clear = block.querySelector('th:last-child').getBoundingClientRect().left >= header.getBoundingClientRect().right - 1;
    block.scrollLeft = 4;
    const partial = await measure();
    block.scrollLeft = 0;
    const reset = await measure();
    block.scrollLeft = block.scrollWidth;
    await measure();
    pane.style.width = '960px';
    const wide = await measure();
    pane.style.width = '300px';
    const narrow = await measure();
    document.body.classList.remove('lumines-pin-dataview-column');
    block.scrollLeft = block.scrollWidth;
    const off = await measure();
    return { start, end, partial, reset, wide, narrow, off, groupMoves, clear, before, after };
  });
  assert.deepEqual(states.before, states.after);
  assert.ok(states.start.overflow && states.end.fixed && states.groupMoves && states.clear);
  assert.ok(!states.wide.overflow && states.narrow.overflow && !states.off.fixed);
  for (const state of [states.start, states.reset, states.wide, states.narrow, states.off]) {
    assert.deepEqual(state.divider, [false, false]);
  }
  if (await page.evaluate(() => CSS.supports('container-type: scroll-state') ||
      (CSS.supports('scroll-timeline: --lumines-dataview-x inline') && CSS.supports('animation-range: 0px 1px')))) {
    assert.deepEqual(states.partial.divider, [true, true]);
    assert.deepEqual(states.end.divider, [true, true]);
  }
}
