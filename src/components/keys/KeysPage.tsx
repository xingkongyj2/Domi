import type { KeyEntry } from "./key-catalog";
import { AnthropicEveryClaudeBot, OpenAiCompatUrl } from "./KeyPanels";
import { KeyRow } from "./KeyRow";

export function KeyCatalogRow({ entry }: { entry: KeyEntry }) {
  return (
    <KeyRow id={entry.id}>
      {entry.id === "anthropic" && <AnthropicEveryClaudeBot />}
      {entry.id === "openaiCompat" && <OpenAiCompatUrl />}
    </KeyRow>
  );
}
