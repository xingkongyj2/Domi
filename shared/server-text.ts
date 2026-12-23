/** Values for the `{placeholders}` of a sentence the server words. */
export type ServerTextParams = Record<string, string | number>;

/** A fixed message identified by its catalog key and interpolation parameters. */
export interface ServerText {
  key: string;
  params?: ServerTextParams;
}

/** A message's `text` the server wrote from a fixed line. */
export interface ServerTextLine {
  /** Catalog key for the accompanying message. */
  textCode?: string;
  /** Values for the placeholders of `textCode`. */
  textParams?: ServerTextParams;
}

/** The fixed name and summary of an activity chip, beside the stored text. */
export interface ServerToolText {
  /** Catalog key for the accompanying message. */
  nameCode?: string;
  /** Values for the placeholders of `nameCode`. */
  nameParams?: ServerTextParams;
  /** Fixed summary words, only while they rebuild `summary`. */
  summaryCode?: string;
  summaryParams?: ServerTextParams;
}

/** The JSON body of a refused request. */
export interface ServerErrorBody {
  /** Message, always present: what a client that does not know `errorKey` shows. */
  error: string;
  /** A machine code clients branch on (`cloud_personal`, `managed_policy`, …). Never a catalog key. */
  code?: string;
  /** A `serverError.*` catalog key a client may show instead of `error`. */
  errorKey?: string;
  /** Values for the placeholders of `errorKey`. */
  errorParams?: ServerTextParams;
}

const REFERENCE_PARAMS = new Set(["limit", "meanwhile", "why"]);
const PART_KEY = /^(?:chat\.notice|routines\.server)\.part\.\w+$/;

/** Only these params may name a catalog piece (`chat.notice.part.*`, `routines.server.part.*`) that a client words;
 * every other param is data, such as a name, a quote or a failure, and is shown exactly as sent. */
export function isReferenceParam(name: string, value: string | number): boolean {
  return REFERENCE_PARAMS.has(name) && typeof value === "string" && PART_KEY.test(value);
}

export function formatServerText(template: string, params: ServerTextParams = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : match,
  );
}
