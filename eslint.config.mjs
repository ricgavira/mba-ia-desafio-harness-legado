import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import balcao from './gates/eslint-regras.mjs'

export default tseslint.config(
  { ignores: ['**/node_modules/**', 'api/dist/**', 'web/dist/**'] },
  {
    files: ['{api,web}/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    // Comentário de configuração no código não desliga regra nenhuma.
    linterOptions: { noInlineConfig: true },
    rules: {
      'no-undef': 'off',
      '@typescript-eslint/no-explicit-any': 'error',
      // `_next` é exigido pela assinatura de 4 argumentos do tratador de erros do Express.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_next$' }],
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true, 'ts-check': false },
      ],
    },
  },
  {
    files: ['{api,web}/src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'],
    ignores: ['{api,web}/src/config/**'],
    plugins: { balcao },
    rules: {
      'balcao/env-so-em-config': 'error',
      'balcao/sem-endereco-fixo': 'error',
    },
  },
)
