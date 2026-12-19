const { Platform } = require("react-native");
const rnUnstable = require("react-native/unstable-internals-do-not-use");

function ConditionallyIgnoredEventHandlers(value) {
  if (Platform.OS === "ios") {
    return value;
  }
  return undefined;
}

const shimmed = Object.create(
  Object.getPrototypeOf(rnUnstable),
  Object.getOwnPropertyDescriptors(rnUnstable)
);
shimmed.ConditionallyIgnoredEventHandlers = ConditionallyIgnoredEventHandlers;

module.exports = shimmed;
