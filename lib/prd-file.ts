// Rules for a PRD loaded from a file (upload button or drag and drop).
// Shared by the browser and the server: no server-only imports here.

// A PRD is at most 50,000 characters (about 200 KB), so a bigger file is
// almost surely the wrong one. 1 MB leaves room for wide characters.
export const PRD_FILE_MAX_BYTES = 1_000_000;

const EXTENSIONS = /\.(md|markdown|txt)$/i;
// Windows often sends no type for .md files, so the name is checked first.
const TYPES = ["text/markdown", "text/x-markdown", "text/plain"];

// Why a file can't be used as a PRD, or null if it can.
export function prdFileError(file: {
  name: string;
  type: string;
  size: number;
}): string | null {
  if (!EXTENSIONS.test(file.name) && !TYPES.includes(file.type)) {
    return "Use a .md or .txt file.";
  }
  if (file.size === 0) return "That file is empty.";
  if (file.size > PRD_FILE_MAX_BYTES) {
    return "That file is too big. The limit is 1 MB.";
  }
  return null;
}

// The title a file suggests: its name without the extension.
export function titleFromFileName(name: string): string {
  return name.replace(EXTENSIONS, "").trim();
}
