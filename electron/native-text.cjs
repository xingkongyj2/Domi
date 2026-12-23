const { zh } = require("./native-locales.json");

function t(key, params) {
  const template = Object.hasOwn(zh, key) ? zh[key] : key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) => (Object.hasOwn(params, name) ? String(params[name]) : match));
}

const legacyErrors = {
  "native.approval.allThreads": "Finish this bot's approval change first. Every thread's provider must support this approval level.",
  "native.approval.pending": "Finish this bot's pending approval change first",
  "native.approval.provider": "Use the bot's provider on this thread before applying its approval level",
  "native.decider.accountRequired": "Add your Cloudflare account ID with the token.",
  "native.decider.jevRejected": "Jev rejected this key. Check it at typesafe.ai and paste it again.",
  "native.decider.workersRejected": "Cloudflare rejected this token. Check that it has Workers AI permission and belongs to this account ID.",
  "native.decider.routerRejected": "OpenRouter rejected this key. Check it at openrouter.ai/keys and paste it again."
};

function matchesLegacyError(key, value) {
  return Object.hasOwn(legacyErrors, key) && legacyErrors[key] === value;
}

module.exports = { t, intlTag: () => "zh-CN", matchesLegacyError };
