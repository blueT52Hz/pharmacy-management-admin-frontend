import globals from 'globals'
import js from '@eslint/js'
import pluginQuery from '@tanstack/eslint-plugin-query'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

const MSG =
  'Không dùng hàm ngày giờ phụ thuộc múi giờ máy. Hãy dùng các hàm trong @/lib/vn-time (formatVnDate, formatVnDateTime, formatVnTime, vnParts, vnTodayIso, addDaysIso, isoToVnLocalInput, vnLocalInputToIso...) để luôn theo giờ Việt Nam.'

export default defineConfig(
  { ignores: ['dist', 'src/components/ui', 'public/**'] },
  {
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommended,
      ...pluginQuery.configs['flat/recommended'],
    ],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
      'no-console': 'error',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          args: 'all',
          argsIgnorePattern: '^_',
          caughtErrors: 'all',
          caughtErrorsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
      // Enforce type-only imports for TypeScript types
      '@typescript-eslint/consistent-type-imports': [
        'error',
        {
          prefer: 'type-imports',
          fixStyle: 'inline-type-imports',
          disallowTypeAnnotations: false,
        },
      ],
      // Prevent duplicate imports from the same module
      'no-duplicate-imports': 'error',
      // Chặn tái phát lỗi múi giờ: ngày giờ luôn theo giờ VN qua @/lib/vn-time.
      'no-restricted-syntax': [
        'error',
      {
        selector: "CallExpression[callee.property.name='toLocaleDateString']",
        message: MSG,
      },
      {
        selector: "CallExpression[callee.property.name='toLocaleTimeString']",
        message: MSG,
      },
      {
        selector: "CallExpression[callee.property.name='getHours']",
        message: MSG,
      },
      {
        selector: "CallExpression[callee.property.name='getMinutes']",
        message: MSG,
      },
      {
        selector: "CallExpression[callee.property.name='getDate']",
        message: MSG,
      },
      {
        selector: "CallExpression[callee.property.name='getMonth']",
        message: MSG,
      },
      {
        selector: "CallExpression[callee.property.name='getFullYear']",
        message: MSG,
      },
      {
        selector: "CallExpression[callee.property.name='getDay']",
        message: MSG,
      },
      {
        selector: "CallExpression[callee.property.name='setHours']",
        message: MSG,
      },
      {
        selector: "CallExpression[callee.property.name='setDate']",
        message: MSG,
      },
      ],
    },
  },
  {
    files: [
      'src/lib/vn-time.ts',
      'src/mocks/**',
      '**/*.test.{ts,tsx}',
      '**/*.tz.test.{ts,tsx}',
      'src/components/ui/**',
    ],
    rules: { 'no-restricted-syntax': 'off' },
  }
)
