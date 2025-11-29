import { jwt } from 'hono/jwt'
import type { MiddlewareHandler } from 'hono'

export type AuthVariables = {
  jwtPayload: {
    sub: string
    role: string
    exp: number
  }
}

/**
 * JWT 认证中间件 - 验证 token 并设置 jwtPayload
 */
export const auth: MiddlewareHandler<{ Variables: AuthVariables }> = async (c, next) => {
  const jwtMiddleware = jwt({
    secret: process.env.JWT_SECRET ?? 'fallback_secret'
  }) as MiddlewareHandler<{ Variables: AuthVariables }>
  
  return jwtMiddleware(c, next)
}