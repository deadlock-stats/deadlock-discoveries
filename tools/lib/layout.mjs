// How the tables are written to disk.

const LONGEST = 5000;

/** A value on one line. One that would be longer than `LONGEST` gets a line for each of its parts instead. */
function lay(value, indent) {
  const line = JSON.stringify(value);
  if (line.length <= LONGEST || typeof value !== "object") return line;
  const inner = `${indent}  `;
  const parts = Array.isArray(value)
    ? value.map((part) => inner + lay(part, inner))
    : Object.entries(value).map(([key, part]) => `${inner}${JSON.stringify(key)}: ${lay(part, inner)}`);
  const [open, close] = Array.isArray(value) ? "[]" : "{}";
  return `${open}\n${parts.join(",\n")}\n${indent}${close}`;
}

/** One entry per line, very long ones over several: git diffs stay readable. */
export const toJson = (table) => `{\n${Object.entries(table).map(([key, value]) => `${JSON.stringify(key)}: ${lay(value, "")}`).join(",\n")}\n}\n`;
