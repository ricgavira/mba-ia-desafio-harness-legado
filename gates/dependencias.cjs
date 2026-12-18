// Regras de dependência (dependency-cruiser). O nome da regra é o ID que sai nos gates.

const pacote = (nomes) => `(^|node_modules/)(${nomes})(/|$)`
const PRISMA = pacote('@prisma/client|[.]prisma')

const regra = (name, comment, from, to) => ({ name, comment, severity: 'error', from, to })

module.exports = {
  forbidden: [
    regra('G4', 'http/ não fala com o banco nem com repositories/', { path: '^api/src/http/' }, {
      path: ['^api/src/repositories/', PRISMA],
    }),
    regra('G6', 'services/ não conhece express, multer nem http/', { path: '^api/src/services/' }, {
      path: ['^api/src/http/', pacote('(@types/)?(express|express-serve-static-core|multer)')],
    }),
    regra('G7', 'openai só em integrations/', { pathNot: '^api/src/integrations/' }, { path: pacote('openai') }),
    regra('G8', 'web/ não importa nada de api/', { path: '^web/' }, { path: '^api/' }),
    regra('G8', 'web/ não importa nada de api/ (caminho que não resolve)', { path: '^web/' }, {
      couldNotResolve: true,
      path: '(^|/)api/(src|prisma|test)(/|$)|^balcao-api',
    }),
    regra('G9', 'sem import circular', { path: '^(api|web)/src/' }, { circular: true }),
    regra('R2', 'cliente do banco só em repositories/', {
      path: '^api/src/',
      pathNot: '^api/src/repositories/',
    }, { path: PRISMA }),
  ],
  options: {
    // Conta também imports só de tipo, que somem na compilação.
    tsPreCompilationDeps: true,
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(api|web)/dist/' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.d.ts', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs', '.json'],
      mainFields: ['main', 'types', 'typings'],
    },
  },
}
