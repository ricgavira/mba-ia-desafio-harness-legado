import express from 'express'
import cors from 'cors'
import { env } from '../config/env'
import type { AttachmentService } from '../services/attachment-service'
import type { AuthService } from '../services/auth-service'
import type { HealthService } from '../services/health-service'
import type { StatsService } from '../services/stats-service'
import type { SuggestionService } from '../services/suggestion-service'
import type { TicketService } from '../services/ticket-service'
import { healthRoutes } from './routes/health'
import { authRoutes } from './routes/auth'
import { ticketRoutes } from './routes/tickets'
import { attachmentRoutes } from './routes/attachments'
import { statsRoutes } from './routes/stats'
import { errorHandler, notFoundHandler } from './errors'

type Services = {
  authService: AuthService
  ticketService: TicketService
  attachmentService: AttachmentService
  suggestionService: SuggestionService
  statsService: StatsService
  healthService: HealthService
}

export function createApp(services: Services) {
  const app = express()

  app.use(cors({ origin: env.webOrigin }))
  app.use(express.json())

  app.use('/api/health', healthRoutes(services.healthService))
  app.use('/api/auth', authRoutes(services.authService))
  app.use('/api/tickets', ticketRoutes(services))
  app.use('/api/attachments', attachmentRoutes(services.attachmentService))
  app.use('/api/stats', statsRoutes(services.statsService))

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
