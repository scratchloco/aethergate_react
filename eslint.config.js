// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = defineConfig([
  expoConfig,
  prettierRecommended,
  {
    ignores: ['dist/*', '.expo/*', 'node_modules/*'],
  },
  {
    // Design tokens only: no raw colors in screens and components (06-design-system.md).
    files: ['app/**/*.{ts,tsx}', 'src/ui/components/**/*.{ts,tsx}', 'src/ui/play/**/*.{ts,tsx}'],
    ignores: ['**/__tests__/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/^#[0-9a-fA-F]{3,8}$/]',
          message: 'Use a color from src/ui/theme/tokens.ts instead of a raw hex color.',
        },
        {
          selector: 'Literal[value=/^rgba?\\(/]',
          message: 'Use a color from src/ui/theme/tokens.ts instead of rgb()/rgba().',
        },
        {
          selector: "Literal[value='white'], Literal[value='black']",
          message: 'Use a color from src/ui/theme/tokens.ts instead of a named color.',
        },
      ],
    },
  },
]);
