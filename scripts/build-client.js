const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild-wasm');

const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');
const entryFile = path.join(rootDir, 'client', 'src', 'main.jsx');
const isWatch = process.argv.includes('--watch');

function syncCssFilename() {
  const generatedCss = path.join(publicDir, 'app.css');
  const targetCss = path.join(publicDir, 'styles.css');
  if (fs.existsSync(generatedCss)) {
    fs.renameSync(generatedCss, targetCss);
  }
}

async function run() {
  const options = {
    entryPoints: [entryFile],
    bundle: true,
    format: 'esm',
    target: ['es2020'],
    outfile: path.join(publicDir, 'app.js'),
    minify: !isWatch,
    sourcemap: isWatch,
    define: {
      'process.env.NODE_ENV': JSON.stringify(isWatch ? 'development' : 'production'),
    },
    loader: {
      '.jsx': 'jsx',
      '.js': 'jsx',
    },
  };

  if (isWatch) {
    const ctx = await esbuild.context({
      ...options,
      plugins: [
        {
          name: 'sync-styles-css',
          setup(build) {
            build.onEnd(() => {
              syncCssFilename();
              console.log('[client] rebuilt public/app.js and public/styles.css');
            });
          },
        },
      ],
    });
    await ctx.watch();
    console.log('[client] watching client/src for changes...');
    return;
  }

  await esbuild.build(options);
  syncCssFilename();
  console.log('[client] built public/app.js and public/styles.css');
}

run().catch((err) => {
  console.error('[client build failed]', err);
  process.exit(1);
});
