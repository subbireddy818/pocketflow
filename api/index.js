const handleRequest = require('../server');

module.exports = async (req, res) => {
  const parsed = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  let routeParam = parsed.searchParams.get('__route');
  if (routeParam) {
    parsed.searchParams.delete('__route');
    routeParam = routeParam.replace(/^\/+/, '');
    if (routeParam === 'api') routeParam = 'api/';
    if (!routeParam.startsWith('api/')) {
      routeParam = `api/${routeParam}`;
    }
    const qs = parsed.searchParams.toString();
    req.url = `/${routeParam}${qs ? `?${qs}` : ''}`;
  }
  return handleRequest(req, res);
};
