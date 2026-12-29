// Blanks a model leaves in a draft, such as "[Your company]" or "{{name}}".
// What reaches other people must not carry them.
const WORDS =
  "you|your|my|our|insert|enter|add|name|surname|company|business|title|role|position|date|time|day|phone|email|address|website|link|url|amount|price|product|service|project|city|signature|recipient|client|contact|" +
  "tu|tus|su|sus|mi|nuestro|nuestra|inserta|insertar|escribe|agrega|nombre|apellido|empresa|compañía|compania|negocio|título|cargo|puesto|fecha|hora|día|teléfono|telefono|correo|dirección|direccion|sitio|enlace|monto|precio|producto|servicio|proyecto|ciudad|firma|destinatario|cliente|contacto";
const MARK = new RegExp(
  // A word of the list inside [...], unless it is a Markdown link.
  `\\[(?=[^\\]\\n]*(?<![\\p{L}\\d])(?:${WORDS})(?![\\p{L}\\d]))[^\\[\\]\\n]{2,80}\\](?!\\()|\\{\\{[^{}\\n]{1,80}\\}\\}`,
  "giu",
);

/** The blanks left in these texts, each once. */
export const blanksIn = (...texts: unknown[]): string[] => [
  ...new Set(texts.flatMap((t) => String(t ?? "").match(MARK) ?? [])),
].slice(0, 10);
