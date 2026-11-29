const defaultOrigins = [
  'https://sourabhwithcode.github.io',
  'http://localhost:8000',
  'http://127.0.0.1:8000',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
];

function allowedOrigins(): Set<string> {
  const configured = Deno.env.get('APP_ALLOWED_ORIGINS');
  const origins = configured ? configured.split(',') : defaultOrigins;
  return new Set(origins.map(origin => origin.trim()).filter(Boolean));
}

export function isAllowedOrigin(origin: string | null): boolean {
  return !origin || allowedOrigins().has(origin);
}

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin');
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-supabase-api-version',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };

  if (origin && allowedOrigins().has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
  }
  return headers;
}
