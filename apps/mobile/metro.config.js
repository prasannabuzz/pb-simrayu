const { getDefaultConfig } = require('expo/metro-config');
const http = require('node:http');
const path = require('node:path');

const config = getDefaultConfig(__dirname);

// The website uses a newer React than Expo 58 is made for, and npm puts both in this repository.
// React Native sits at the root, next to the website's copy, so without this rule the app would load two Reacts and fail.
const ours = path.join(__dirname, 'package.json');
const isReact = (name) => /^react(-dom)?($|\/)/.test(name);
const before = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, name, platform) => {
  const from = isReact(name) ? { ...context, originModulePath: ours } : context;
  return (before ?? context.resolveRequest)(from, name, platform);
};

// Android 17 stops apps from reaching the computer's API. It still reaches this server, through the emulator's own link, so requests for the API are passed on.
// Only for this computer and its emulators: the Wi-Fi must not get to a local API this way.
const here = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
const toApi = (req, res) => {
  const on = http.request({ host: '127.0.0.1', port: 4000, path: req.url, method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  on.on('error', () => { if (res.headersSent) res.destroy(); else res.writeHead(502).end(); });
  res.on('close', () => on.destroy());
  req.pipe(on);
};
const wrap = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (metro, server) => {
  const rest = wrap ? wrap(metro, server) : metro;
  return (req, res, next) => (req.url.startsWith('/v1/') && here.includes(req.socket.remoteAddress) ? toApi(req, res) : rest(req, res, next));
};

module.exports = config;
