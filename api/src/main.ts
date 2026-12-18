// Ponto de montagem: é o único lugar da API que liga repositórios a serviços.
import { env } from './config/env'
import { createApp } from './http/app'
import { attachmentRepository } from './repositories/attachment-repository'
import { healthRepository } from './repositories/health-repository'
import { replyRepository } from './repositories/reply-repository'
import { statsRepository } from './repositories/stats-repository'
import { ticketRepository } from './repositories/ticket-repository'
import { userRepository } from './repositories/user-repository'
import { AttachmentService } from './services/attachment-service'
import { AuthService } from './services/auth-service'
import { HealthService } from './services/health-service'
import { StatsService } from './services/stats-service'
import { SuggestionService } from './services/suggestion-service'
import { TicketService } from './services/ticket-service'

const ticketService = new TicketService(ticketRepository, replyRepository)

const app = createApp({
  authService: new AuthService(userRepository),
  ticketService,
  attachmentService: new AttachmentService(attachmentRepository, ticketService),
  suggestionService: new SuggestionService(ticketService, userRepository),
  statsService: new StatsService(statsRepository),
  healthService: new HealthService(healthRepository),
})

app.listen(env.port, () => {
  console.log(`API rodando na porta ${env.port}`)
})
