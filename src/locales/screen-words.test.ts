import { describe, expect, it } from "vitest";

import { FINAL_ACTIONS, SECRET_FIELDS } from "../../server/saved-steps/screen-words";
import { APP_LANGUAGE } from "../../shared/app-language";

describe("the words saved steps look for on another app's screen", () => {
  it("cover every language the app ships, so a new language never lets a final action or a secret field through", () => {
    expect(Object.keys(FINAL_ACTIONS)).toContain(APP_LANGUAGE);
    expect(Object.keys(SECRET_FIELDS)).toContain(APP_LANGUAGE);
  });
});
