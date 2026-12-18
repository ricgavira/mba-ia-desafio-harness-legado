import type { Reply } from '../domain/ticket'
import { prisma } from './prisma'

export interface ReplyRepository {
  create(data: { ticketId: string; authorId: string; body: string }): Promise<Reply>
}

export const replyRepository: ReplyRepository = {
  create: (data) =>
    prisma.reply.create({
      data,
      include: { author: { select: { id: true, name: true, role: true } } },
    }),
}
