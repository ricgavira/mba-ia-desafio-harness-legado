// Toda variável de ambiente da API e do worker é lida aqui ou em database.ts.
// Os padrões valem para uma cópia só; `npm run subir` define os de cada cópia.
export const env = {
  port: process.env.PORT || 4000,
  webOrigin: process.env.WEB_ORIGIN || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret',
  uploadDir: process.env.UPLOAD_DIR || '/tmp/balcao/uploads',
  triageIntervalMs: Number(process.env.TRIAGE_INTERVAL_MS || 2000),
  aiMode: process.env.AI_MODE === 'openai' ? ('openai' as const) : ('fake' as const),
  openaiApiKey: process.env.OPENAI_API_KEY,
}
