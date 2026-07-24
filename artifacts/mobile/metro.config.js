const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);

config.resolver.sourceExts = [...(config.resolver.sourceExts || []), "es.js"];

config.resolver.blockList = [
  ...(config.resolver.blockList ? (Array.isArray(config.resolver.blockList) ? config.resolver.blockList : [config.resolver.blockList]) : []),
  new RegExp(path.resolve(__dirname, ".local/state/workflow-logs").replace(/[/\\]/g, "[/\\\\]") + ".*"),
];

config.watcher = {
  ...config.watcher,
  additionalExts: config.watcher?.additionalExts || [],
};

// react-native-onesignal is native-only (no web build). On the web bundle,
// resolve it to an empty module so Metro doesn't choke — lib/onesignal.ts
// already no-ops on web (Platform.OS !== "web" guard), so nothing calls it.
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === "web" && moduleName === "react-native-onesignal") {
    return { type: "empty" };
  }
  return (defaultResolveRequest || context.resolveRequest)(
    context,
    moduleName,
    platform,
  );
};

module.exports = config;
