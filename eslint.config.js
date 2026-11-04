// ESLint flat config: the recommended rules for the root's CommonJS Node code (the guard hook and
// scripts/). Each side keeps its own config in its folder once it has code. Formatting is left to
// Prettier (.prettierrc); the recommended set has no formatting rules, so the two never clash.
const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  { ignores: ['node_modules/', 'backend/', 'frontend/'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
];
