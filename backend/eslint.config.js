const js = require('@eslint/js')
const globals = require('globals')

module.exports = [
  js.configs.recommended,
  {
    languageOptions: {
      sourceType: 'commonjs',
      globals: {
        ...globals.node,
        ...globals.jest
      }
    },
    rules: {
      indent: ['error', 2, { SwitchCase: 1 }],
      quotes: ['error', 'single', { avoidEscape: true }],
      semi: ['error', 'never'],
      'max-len': ['error', { code: 120, ignoreStrings: true, ignoreTemplateLiterals: true }],
      eqeqeq: ['error', 'always'],
      'no-var': 'error',
      'prefer-const': 'error',
      'no-console': ['error', { allow: ['error', 'warn', 'info', 'debug'] }],
      'no-restricted-syntax': ['error', {
        selector: 'MemberExpression[object.name="process"][property.name="env"]',
        message: '禁止直接访问 process.env，请通过 src/config/index.js 读取配置'
      }],
      'object-curly-spacing': ['error', 'always'],
      'comma-dangle': ['error', 'never'],
      'no-unused-vars': ['error', { caughtErrors: 'none', argsIgnorePattern: '^_' }]
    }
  },
  {
    files: ['src/utils/logger.js', 'src/config/**/*.js'],
    rules: {
      'no-console': 'off',
      'no-restricted-syntax': 'off'
    }
  },
  {
    files: ['src/__tests__/**/*.js'],
    rules: {
      semi: 'off'
    }
  },
  {
    ignores: ['node_modules/', 'coverage/', 'scripts/']
  }
]
