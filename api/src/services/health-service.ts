import type { HealthRepository } from '../repositories/health-repository'

export class HealthService {
  constructor(private health: HealthRepository) {}

  async checkDatabase() {
    await this.health.ping()
  }
}
