import type { Role } from './ticket'

export type User = {
  id: string
  name: string
  email: string
  passwordHash: string
  role: Role
  createdAt: Date
}

export type NewUser = {
  name: string
  email: string
  passwordHash: string
  role?: Role
}
