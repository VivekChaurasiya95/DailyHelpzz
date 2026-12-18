const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");
const fs = require("fs");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules"),
];

const singletonPackages = ["react", "react-dom", "react-native", "react-native-web"];
const singletonRoots = Object.fromEntries(
  singletonPackages.map((pkg) => {
    const candidate = path.resolve(projectRoot, "node_modules", pkg);
    return [pkg, fs.existsSync(candidate) ? fs.realpathSync(candidate) : candidate];
  })
);

const originalResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  for (const pkg of singletonPackages) {
    if (moduleName === pkg || moduleName.startsWith(`${pkg}/`)) {
      const rest = moduleName.slice(pkg.length);
      const target = `${singletonRoots[pkg]}${rest}`;
      if (originalResolveRequest) {
        return originalResolveRequest(context, target, platform);
      }
      return context.resolveRequest(context, target, platform);
    }
  }
  if (originalResolveRequest) {
    return originalResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;

