import { PrismaClient } from '@prisma/client'
import { database } from '../config/database'

export const prisma = new PrismaClient({
  datasources: { db: { url: database.DATABASE_URL } },
  log: database.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
})
