// Escapes LIKE wildcards so user input is matched literally, for a contains-search
// on a lower-cased search_text column.
export function containsPattern(text: string): string {
  return `%${text.toLocaleLowerCase("sv").replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}
