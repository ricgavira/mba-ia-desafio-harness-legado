// Acesso do worker de triagem ao banco.
import type { TicketCategory, TicketPriority } from '../domain/ticket'
import { prisma } from './prisma'

export const triageRepository = {
  findPending: (limit: number) =>
    prisma.ticket.findMany({
      where: { triageStatus: 'pending' },
      orderBy: { createdAt: 'asc' },
      take: limit,
    }),

  markDone: (id: string, result: { category: TicketCategory; priority: TicketPriority }) =>
    prisma.ticket.update({
      where: { id },
      data: { category: result.category, priority: result.priority, triageStatus: 'done' },
    }),

  markFailed: (id: string) => prisma.ticket.update({ where: { id }, data: { triageStatus: 'failed' } }),
}
