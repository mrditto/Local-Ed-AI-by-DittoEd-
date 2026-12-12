import { saveGeneratedFile, type SaveFileResult } from "../utils/exportMessage";

export function saveProgressFile(content: Uint8Array | string, extension: "pdf"|"csv"|"json", baseFilename: string): Promise<SaveFileResult> {
  return saveGeneratedFile(typeof content === "string" ? new TextEncoder().encode(content) : content, {
    baseFilename,extension,dialogTitle:"Save Goal Progress export",
    mimeType:{pdf:"application/pdf",csv:"text/csv;charset=utf-8",json:"application/json"}[extension],
  });
}
