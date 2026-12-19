const { zh, legacyErrors } = require("./native-locales.json");

function t(key, params) {
  const template = Object.hasOwn(zh, key) ? zh[key] : key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) => (Object.hasOwn(params, name) ? String(params[name]) : match));
}

function matchesLegacyError(key, value) {
  return Object.hasOwn(legacyErrors, key) && legacyErrors[key] === value;
}

module.exports = { t, intlTag: () => "zh-CN", matchesLegacyError };
