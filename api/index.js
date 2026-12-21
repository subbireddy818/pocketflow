const handleRequest = require('../server');

function extractForwardedPath(req, parsed) {
  const fromSearch = parsed.searchParams.getAll('path');
  if (fromSearch.length > 0) {
    parsed.searchParams.delete('path');
    return fromSearch.join('/');
  }

  const fromLegacy = parsed.searchParams.getAll('__route');
  if (fromLegacy.length > 0) {
    parsed.searchParams.delete('__route');
    return fromLegacy.join('/');
  }

  const qPath = req.query?.path ?? req.query?.__route;
  if (qPath) {
    return Array.isArray(qPath) ? qPath.join('/') : String(qPath);
  }

  const headerUrl = req.headers['x-vercel-original-url'] || req.headers['x-forwarded-uri'];
  if (typeof headerUrl === 'string' && headerUrl.startsWith('/api/') && !headerUrl.startsWith('/api/index')) {
    return headerUrl.split('?')[0];
  }

  const routeMatches = req.headers['x-now-route-matches'];
  if (typeof routeMatches === 'string' && routeMatches) {
    const m = new URLSearchParams(routeMatches);
    const matched = m.get('path') || m.get('1');
    if (matched) return matched;
  }

  return null;
}

module.exports = async (req, res) => {
  const parsed = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const extracted = extractForwardedPath(req, parsed);
  let targetUrl = req.url || '/';
  if (extracted) {
    let clean = String(extracted).replace(/^\/+/, '');
    if (clean && !clean.startsWith('api/')) {
      clean = `api/${clean}`;
    }
    if (clean) {
      const qs = parsed.searchParams.toString();
      targetUrl = `/${clean}${qs ? `?${qs}` : ''}`;
    }
  }
  return handleRequest(req, res, targetUrl);
};
