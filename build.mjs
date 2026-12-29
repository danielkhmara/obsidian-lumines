import { watch, writeFileSync } from 'node:fs';
import { compile } from 'sass';

function build() {
  const { css } = compile('src/theme.scss', { charset: false });
  // Sass omits the blank line after comments and some at-rules.
  const formatted = css
    .replace(/\n+(?=\/\* SECTION: )/g, '\n\n')
    .replace(/([;}])\n(?= *\/\* SUBSECTION: )/g, '$1\n\n')
    .replace(/^( *})\n(?= *[^}\s])/gm, '$1\n\n');
  writeFileSync('theme.css', formatted + '\n');
  console.log('Built theme.css');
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

  watch('src', { recursive: true }, (_, filename) => {
    if (filename && !filename.endsWith('.scss')) return;
    clearTimeout(timer);
    timer = setTimeout(rebuild, 100);
  });
  rebuild();
} else {
  build();
}
