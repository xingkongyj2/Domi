import nativeText from "./native-text.cjs";
export const CREDENTIAL_PATCH = {
  anthropicApiKey: (value, options) => ({ anthropic: { key: value, ...(options?.everyClaudeBot === false ? { everyClaudeBot: false } : {}) } }),
  deepseekApiKey: (value) => ({ deepseek: { key: value } }),
  qwenApiKey: (value) => ({ qwenApi: { key: value } }),
  openaiCompatApiKey: (value) => ({ openaiCompat: { key: value } }),
  boxToken: (value) => ({ box: { token: value } }),
  ttsKey: (value) => ({ tts: { key: value } }),
  fishAudioKey: (value) => ({ tts: { fishKey: value } }),
  geminiTtsKey: (value) => ({ tts: { geminiKey: value } }),
  jevApiKey: (value) => ({ decider: { key: value } }),
  openrouterDeciderKey: (value) => ({ decider: { openrouterKey: value } }),
  workersAiToken: (value) => ({ decider: { workersAiToken: value } }),
  customDeciderKey: (value) => ({ decider: { customKey: value } }),
  aliyunImageApiKey: (value) => ({ imageGen: { aliyunKey: value } }),
  openaiImageApiKey: (value) => ({ imageGen: { key: value } }),
  xaiImageApiKey: (value) => ({ imageGen: { xaiKey: value } }),
  openrouterImageApiKey: (value) => ({ imageGen: { openrouterKey: value } }),
  customImageApiKey: (value) => ({ imageGen: { customApiKey: value } }),
  geminiImageApiKey: (value) => ({ imageGen: { geminiKey: value } }),
  openaiLiveKey: (value) => ({ live: { key: value } }),
  tregApiKey: (value) => ({ treg: { key: value } }),
  postizApiKey: (value) => ({ postiz: { key: value } }),
};

export function serveCredentialSaves({ ipcMain, localOnly, save }) {
  ipcMain.handle("credential:set", localOnly("credential:set", (_event, name, value, options) => save(name, value, options)));
}

const DECIDER_ERRORS = Object.freeze({
  "serverError.decider.accountRequired": "native.decider.accountRequired",
  "serverError.decider.jevRejected": "native.decider.jevRejected",
  "serverError.decider.workersRejected": "native.decider.workersRejected",
  "serverError.decider.routerRejected": "native.decider.routerRejected",
});

/** Electron 43's ipcMain.handle sends a thrown error to the page as its toString(), so a key the provider refused travels as its name. */
export function credentialSaveError(status, body, t = nativeText.englishText.t) {
  const key = Object.hasOwn(DECIDER_ERRORS, body?.errorKey) ? DECIDER_ERRORS[body.errorKey] : undefined;
  const message = key && body?.error === nativeText.englishText.t(key) ? t(key) : body?.error;
  const error = new Error(message || `Could not save credential (HTTP ${status})`);
  if (body?.code === "key_rejected") error.name = "KeyRejected";
  error.status = status;
  return error;
}
