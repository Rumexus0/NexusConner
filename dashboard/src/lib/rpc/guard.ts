import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { csrfMiddleware } from '@/lib/security/csrf';
import { checkApiRateLimit, checkRateLimit, getRateLimitHeaders } from '@/lib/security/rateLimiter';
import { validateRequestBody } from '@/lib/security/validator';

const RPC_WRITE_LIMIT = {
  windowMs: 60 * 1000,
  maxRequests: 25,
  blockDurationMs: 60 * 1000,
};

interface SessionUser {
  id?: string;
}

interface SessionShape {
  user?: SessionUser;
}

export interface RpcAuthSuccess {
  ok: true;
  userId: string;
  ip: string;
  response?: NextResponse;
}

export interface RpcAuthFailure {
  ok: false;
  response: NextResponse;
  userId?: undefined;
  ip?: undefined;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || '0.0.0.0';
  }
  return request.headers.get('x-real-ip')?.trim() || '0.0.0.0';
}

export async function requireRpcAuth(
  request: Request,
  options?: { isWrite?: boolean; checkCsrf?: boolean }
): Promise<RpcAuthSuccess | RpcAuthFailure> {
  const ip = getClientIp(request);

  if (options?.checkCsrf) {
    const csrfError = csrfMiddleware(request, ip) as { error: string; status: number } | null;
    if (csrfError) {
      return {
        ok: false,
        response: NextResponse.json({ error: csrfError.error }, { status: csrfError.status }),
      };
    }
  }

  const session = (await getSession()) as SessionShape;
  const userId = session?.user?.id;
  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Bu işlem için Discord ile giriş yapmalısınız.' },
        { status: 401 }
      ),
    };
  }

  const apiLimit = (checkApiRateLimit as (clientIp: string, uid?: string | null) => {
    allowed: boolean;
    remaining: number;
    resetIn: number;
    retryAfter: number | null;
  })(ip, userId);
  if (!apiLimit.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Çok fazla istek gönderildi. Lütfen biraz bekleyin.' },
        { status: 429, headers: getRateLimitHeaders(apiLimit) }
      ),
    };
  }

  if (options?.isWrite) {
    const writeLimit = checkRateLimit(`rpc_write:${userId}`, RPC_WRITE_LIMIT) as {
      allowed: boolean;
      remaining: number;
      resetIn: number;
      retryAfter: number | null;
    };
    if (!writeLimit.allowed) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Yazma hız limitine ulaşıldı. Lütfen biraz bekleyin.' },
          { status: 429, headers: getRateLimitHeaders(writeLimit) }
        ),
      };
    }
  }

  return { ok: true, userId, ip };
}

export function scanRpcBodyForAttacks(
  body: unknown,
  ip: string,
  endpoint: string
): NextResponse | null {
  if (!body || typeof body !== 'object') return null;
  const check = validateRequestBody(body, ip, endpoint) as {
    safe: boolean;
    attackType: string | null;
    field: string | null;
  };
  if (!check.safe) {
    return NextResponse.json(
      { error: 'Güvenlik kontrolü nedeniyle istek reddedildi.' },
      { status: 400 }
    );
  }
  return null;
}

export function parsePositiveIntId(raw: string | null | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return id;
}
