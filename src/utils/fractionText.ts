/** Readable fractions without requiring a math font or network math renderer. */
export function formatFractionText(markdown: string): string {
  // Preserve fenced and inline code verbatim.
  return markdown.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`)/g).map((part, index) => {
    if (index % 2) return part;
    const convert = (text: string): string => {
      let result = text;
      // Innermost groups first, including nested fractions; bound the work.
      for (let depth = 0; depth < 16; depth++) {
        const next = result.replace(/\\(?:dfrac|tfrac|frac)\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g,
          (_, numerator: string, denominator: string) => {
            const term = (value: string) => /^-?\d+(?:\.\d+)?$/.test(value.trim()) ? value.trim() : `(${value.trim()})`;
            return `${term(numerator)}/${term(denominator)}`;
          });
        if (next === result) break;
        result = next;
      }
      return result;
    };
    // Remove math delimiters only when we successfully convert their entire content.
    part = part.replace(/\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]|\$\$([\s\S]*?)\$\$|\$([^$\n]+)\$/g,
      (original, ...groups: unknown[]) => {
        const body = groups.slice(0, 4).find(value => typeof value === "string") as string;
        const converted = convert(body)
          .replace(/\\(?:qquad|quad)\b/g, " ")
          .replace(/\\times\b/g, "×")
          .replace(/\\div\b/g, "÷");
        return converted !== body && !/[\\{}]/.test(converted) ? converted.trim() : original;
      });
    return convert(part);
  }).join("");
}
