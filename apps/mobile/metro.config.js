const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules"),
];

const singletonPackages = ["react", "react-dom", "react-native", "react-native-web"];
const projectOrigin = path.join(projectRoot, "package.json");
const unstableShimPath = path.join(projectRoot, "unstable-internals-shim.js");

const originalResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (
    moduleName === "react-native/unstable-internals-do-not-use" &&
    context.originModulePath !== unstableShimPath
  ) {
    return {
      filePath: unstableShimPath,
      type: "sourceFile",
    };
  }
  const isSingleton = singletonPackages.some(
    (pkg) => moduleName === pkg || moduleName.startsWith(`${pkg}/`)
  );
  const nextContext = isSingleton
    ? { ...context, originModulePath: projectOrigin }
    : context;
  if (originalResolveRequest) {
    return originalResolveRequest(nextContext, moduleName, platform);
  }
  return nextContext.resolveRequest(nextContext, moduleName, platform);
};

module.exports = config;

