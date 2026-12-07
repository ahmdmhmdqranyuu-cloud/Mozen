const esbuild = require('esbuild');

module.exports = {
  process(sourceText, sourcePath) {
    const isTsx = sourcePath.endsWith('.tsx') || sourcePath.endsWith('.jsx');
    const loader = isTsx ? 'tsx' : 'ts';
    const result = esbuild.transformSync(sourceText, {
      loader,
      format: 'cjs',
      target: 'es2022',
      jsx: 'automatic',
      sourcemap: 'inline',
      sourcefile: sourcePath,
    });
    return {
      code: result.code,
      map: result.map || undefined,
    };
  },
};
