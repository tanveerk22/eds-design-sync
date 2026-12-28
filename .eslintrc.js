module.exports = {
  root: true,
  extends: 'airbnb-base',
  env: {
    browser: true,
  },
  parser: '@babel/eslint-parser',
  parserOptions: {
    allowImportExportEverywhere: true,
    sourceType: 'module',
    requireConfigFile: false,
  },
  rules: {
    'no-console': 'off',
    'import/extensions': ['error', { js: 'always' }], // require js file extensions in imports
    'linebreak-style': ['error', 'unix'], // enforce unix linebreaks
    'no-param-reassign': [2, { props: false }], // allow modifying properties of param
  },
  overrides: [{
    files: ['tools/**/*.mjs', 'test/**/*.mjs'],
    env: { node: true, es2022: true, browser: false },
    parserOptions: { ecmaVersion: 2022 },
    rules: {
      'import/extensions': ['error', { js: 'always', mjs: 'always' }],
      'import/no-unresolved': ['error', { ignore: ['^node:'] }],
    },
  }],
};
