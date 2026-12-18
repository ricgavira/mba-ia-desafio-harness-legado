import { z } from 'zod'

// Separado de env.ts porque exige DATABASE_URL, e os testes unitários rodam sem banco.
const schema = z.object({
  DATABASE_URL: z.string().min(1),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
})

export const database = schema.parse(process.env)
