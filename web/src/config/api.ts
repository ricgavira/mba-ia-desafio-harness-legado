// Único lugar do front que lê import.meta.env. `npm run subir` define VITE_API_URL por cópia.
export const API_URL: string = import.meta.env.VITE_API_URL || 'http://localhost:4000'
