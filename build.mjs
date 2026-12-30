import { readFileSync, watch, writeFileSync } from 'node:fs';
import { compile, SassString } from 'sass';

function asset([path, mime]) {
  const name = path.assertString().text;
  const bytes = readFileSync('src/assets/' + name);
  const data = name.endsWith('.svg')
    ? 'image/svg+xml,' + encodeURI(bytes.toString().trim()).replaceAll('#', '%23').replaceAll('(', '%28').replaceAll(')', '%29')
    : mime.assertString().text + ';base64,' + bytes.toString('base64');
  return new SassString('url("data:' + data + '")', { quotes: false });
}

function build() {
  const { version, minAppVersion } = JSON.parse(readFileSync('manifest.json', 'utf8'));
  for (const value of [version, minAppVersion]) {
    if (!/^\d+\.\d+\.\d+$/.test(value)) throw new Error('Expected x.y.z versions in manifest.json');
  }
  const { css } = compile('src/theme.scss', { charset: false, functions: { 'asset($path, $mime: null)': asset } });
  // Restore quotes removed by Sass, skipping comments and string contents.
  const quoted = css.replace(
    /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\[([\w-]+)=([\w-]+)\]/g,
    (match, name, value) => name ? '[' + name + '="' + value + '"]' : match
  );
  // Sass omits the blank line after comments and some at-rules.
  const formatted = quoted
    .replace('{{version}}', version)
    .replace('{{minAppVersion}}', minAppVersion)
    .replace(/\n+(?=\/\* SECTION: )/g, '\n\n')
    .replace(/([;}]|\*\/)\n(?= *\/\* SUBSECTION: )/g, '$1\n\n')
    // Separate custom properties from adjacent ordinary declarations.
    .replace(/^( +-?[a-z][\w-]*: .*;)\n(?= +--)/gm, '$1\n\n')
    .replace(/^( +--[\w-]+: .*;)\n(?= +[a-z])/gm, '$1\n\n')
    .replace(/^( *})\n(?= *[^}\s])/gm, '$1\n\n');
  const output = formatted + '\n';
  if (process.argv.includes('--check')) {
    if (readFileSync('theme.css', 'utf8').replace(/\r\n/g, '\n') !== output) {
      throw new Error('theme.css is stale. Run npm run build.');
    }
    console.log('theme.css is up to date');
    return;
  }
  writeFileSync('theme.css', output);
  console.log(`Built theme.css • Lumines ${version} • Obsidian >= ${minAppVersion}`);
  if (process.argv.includes('--release-info')) {
    console.log(`Tag: ${version}\nRelease: ${version}`);
  }
}

if (process.argv.includes('--watch')) {
  let timer;
  function rebuild() {
    try {
      build();
    } catch (error) {
      console.error(error.message);
    }
  }

  function scheduleBuild() {
    clearTimeout(timer);
    timer = setTimeout(rebuild, 100);
  }
  watch('src', { recursive: true }, (_, filename) => {
    if (!filename || /\.(scss|svg|woff2)$/.test(filename)) scheduleBuild();
  });
  watch('.', (_, filename) => {
    if (filename === 'manifest.json') scheduleBuild();
  });
  rebuild();
} else {
  build();
}
