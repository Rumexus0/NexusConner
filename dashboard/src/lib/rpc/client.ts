export async function parseApiJson<T>(
  response: Response,
  fallbackError: string
): Promise<T> {
  const contentType = response.headers.get('content-type') || '';
  const text = await response.text();

  if (!text.trim()) {
    if (!response.ok) {
      throw new Error(`${fallbackError} (HTTP ${response.status})`);
    }
    return {} as T;
  }

  if (contentType.includes('application/json') || text.trim().startsWith('{') || text.trim().startsWith('[')) {
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new Error(`${fallbackError} (Geçersiz JSON yanıtı, HTTP ${response.status})`);
    }
  }

  if (text.trimStart().toLowerCase().startsWith('<!doctype') || text.trimStart().startsWith('<')) {
    throw new Error(
      `Sunucu JSON yerine HTML yanıtı döndürdü (HTTP ${response.status}). Yeni RPC rotaları için sunucuda yeniden build ve restart gerekebilir.`
    );
  }

  throw new Error(`${fallbackError} (HTTP ${response.status})`);
}
