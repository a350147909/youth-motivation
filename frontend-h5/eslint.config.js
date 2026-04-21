import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import globals from 'globals'

export default [
  js.configs.recommended,
  ...pluginVue.configs['flat/essential'],
  {
    languageOptions: {
      sourceType: 'module',
      parserOptions: {
        ecmaVersion: 'latest'
      },
      globals: globals.browser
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
      'no-restricted-imports': ['error', {
        paths: [{
          name: 'axios',
          message: '禁止直接 import axios，请使用封装的 api.service.js'
        }]
      }],
      'no-restricted-globals': ['error', 'localStorage', 'sessionStorage'],
      'object-curly-spacing': ['error', 'always'],
      'comma-dangle': ['error', 'never'],
      'no-unused-vars': ['error', { caughtErrors: 'none' }],
      'vue/multi-word-component-names': 'off'
    }
  },
  {
    files: ['src/utils/logger.js', 'src/services/api.service.js', 'src/utils/storage.js', 'src/utils/progressStorage.js'],
    rules: {
      'no-console': 'off',
      'no-restricted-imports': 'off',
      'no-restricted-globals': 'off'
    }
  },
  {
    files: ['src/__tests__/**/*.js'],
    rules: {
      'no-restricted-globals': 'off'
    }
  },
  {
    ignores: ['node_modules/', 'dist/', 'coverage/']
  }
]
