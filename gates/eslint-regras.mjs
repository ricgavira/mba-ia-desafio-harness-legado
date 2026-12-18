// Regras próprias de ESLint: G5 (ambiente só em config/) e R1 (sem endereço fixo).

const GLOBAIS = new Set(['globalThis', 'global', 'window', 'self'])
const MODULOS_PROCESS = new Set(['process', 'node:process'])

function nomeDaPropriedade(node) {
  if (!node.computed) return node.property.name
  if (node.property.type === 'Literal') return String(node.property.value)
  if (node.property.type === 'TemplateLiteral' && node.property.expressions.length === 0) {
    return node.property.quasis[0].value.cooked
  }
  return null
}

// `expr` é `process` ou `import.meta`: só passa se for usado para ler outra propriedade fixa.
function leAmbiente(expr) {
  const pai = expr.parent
  if (pai.type === 'UnaryExpression' && pai.operator === 'typeof') return false
  if (pai.type !== 'MemberExpression' || pai.object !== expr) return true
  const nome = nomeDaPropriedade(pai)
  return nome === null || nome === 'env'
}

const envSoEmConfig = {
  meta: { type: 'problem', schema: [], messages: { env: 'Variável de ambiente só pode ser lida em src/config/.' } },
  create(context) {
    const checar = (expr) => {
      if (leAmbiente(expr)) context.report({ node: expr, messageId: 'env' })
    }
    const checarReferencias = (referencias) => {
      for (const referencia of referencias) {
        const id = referencia.identifier
        if (!id.parent.type.startsWith('TS')) checar(id)
      }
    }
    return {
      'Program:exit'(programa) {
        const escopo = context.sourceCode.getScope(programa)
        const soltas = escopo.through.filter((r) => r.identifier.name === 'process')
        const globais = escopo.set.get('process')?.references ?? []
        checarReferencias(new Set([...soltas, ...globais]))
      },
      MemberExpression(node) {
        if (node.object.type === 'Identifier' && GLOBAIS.has(node.object.name) && nomeDaPropriedade(node) === 'process') {
          checar(node)
        }
      },
      MetaProperty(node) {
        if (node.meta.name === 'import') checar(node)
      },
      ImportDeclaration(node) {
        if (!MODULOS_PROCESS.has(node.source.value)) return
        for (const especificador of node.specifiers) {
          if (especificador.type === 'ImportSpecifier') {
            const importado = especificador.imported.name ?? especificador.imported.value
            if (importado === 'env') context.report({ node: especificador, messageId: 'env' })
            if (importado !== 'default') continue
          }
          for (const variavel of context.sourceCode.getDeclaredVariables(especificador)) {
            checarReferencias(variavel.references)
          }
        }
      },
      ExportNamedDeclaration(node) {
        if (node.source && MODULOS_PROCESS.has(node.source.value)) context.report({ node, messageId: 'env' })
      },
      ImportExpression(node) {
        if (MODULOS_PROCESS.has(node.source.value)) context.report({ node, messageId: 'env' })
      },
      CallExpression(node) {
        if (node.callee.name === 'require' && MODULOS_PROCESS.has(node.arguments[0]?.value)) checar(node)
      },
    }
  },
}

const ENDERECO_FIXO = /localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|(^|[^\w.])\/tmp(\/|$)/i

const semEnderecoFixo = {
  meta: {
    type: 'problem',
    schema: [],
    messages: { fixo: 'Endereço ou pasta fixa: leia de src/config/, senão duas cópias colidem.' },
  },
  create(context) {
    const checar = (node, texto) => {
      if (ENDERECO_FIXO.test(texto)) context.report({ node, messageId: 'fixo' })
    }
    return {
      Literal(node) {
        if (typeof node.value === 'string') checar(node, node.value)
      },
      TemplateElement(node) {
        checar(node, node.value.raw)
      },
    }
  },
}

export default {
  rules: { 'env-so-em-config': envSoEmConfig, 'sem-endereco-fixo': semEnderecoFixo },
}
