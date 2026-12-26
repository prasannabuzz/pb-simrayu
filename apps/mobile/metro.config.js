const { getDefaultConfig } = require('expo/metro-config');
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

module.exports = config;
