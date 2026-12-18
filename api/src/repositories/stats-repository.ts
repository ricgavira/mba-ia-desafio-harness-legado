import { prisma } from './prisma'

type Count = { key: string | null; count: number }

export interface StatsRepository {
  countByStatus(): Promise<Count[]>
  countByCategory(): Promise<Count[]>
  countByPriority(): Promise<Count[]>
}

export const statsRepository: StatsRepository = {
  async countByStatus() {
    const rows = await prisma.ticket.groupBy({ by: ['status'], _count: { _all: true } })
    return rows.map((row) => ({ key: row.status, count: row._count._all }))
  },
  async countByCategory() {
    const rows = await prisma.ticket.groupBy({ by: ['category'], _count: { _all: true } })
    return rows.map((row) => ({ key: row.category, count: row._count._all }))
  },
  async countByPriority() {
    const rows = await prisma.ticket.groupBy({ by: ['priority'], _count: { _all: true } })
    return rows.map((row) => ({ key: row.priority, count: row._count._all }))
  },
}
