import { readFileSync } from "node:fs";

export function domiMark() {
  const mark = readFileSync(new URL("./resources/tray-icon.png", import.meta.url));
  return `<img class="brand-mark" width="52" height="52" alt="" src="data:image/png;base64,${mark.toString("base64")}">`;
}

export const DOMI_WORDMARK_SVG = `<svg class="brand-wordmark" viewBox="0 0 141 50" fill="currentColor" aria-hidden="true">
<path fill-rule="evenodd" d="M2 4H19C34 4 41 12 41 25S33 46 19 46H2ZM14 14V36H19C26 36 29 32 29 25S26 14 19 14Z M57 14C68 14 74 21 74 30.5S68 47 57 47S40 40 40 30.5S46 14 57 14ZM57 22.5C53 22.5 51 25 51 30.5S53 38.5 57 38.5S63 36 63 30.5S61 22.5 57 22.5Z"/>
<path d="M75 15H85.5V19C90 12 102 12 105 19C112 10 126 13 126 25V46H115V28C115 21 106 21 106 28V46H95V28C95 21 86 21 86 28V46H75ZM128 15H139V46H128ZM128 3H139V12H128Z"/>
</svg>`;
