// Erro de regra de negócio. O tratador de erros da API o converte em resposta.
export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}
