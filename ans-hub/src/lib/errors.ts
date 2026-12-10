/**
 * Turning a Frappe error into something a member can act on.
 *
 * The SDK hands back `message: "There was an error."` whenever the response has
 * no top-level message, and the reason Frappe actually threw is somewhere else:
 * `_server_messages` (a JSON array of JSON strings, each with its own `message`,
 * sometimes carrying HTML) or `exception` ("frappe.exceptions.ValidationError:
 * Event title is required"). Showing `message` alone is how a precise server
 * error turns into a blank "could not submit".
 */

/** The SDK's placeholder, which tells the reader nothing. */
const GENERIC = "There was an error.";

function stripHtml(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

/** Messages Frappe raised with frappe.throw / msgprint, newest first. */
function serverMessages(raw: unknown): string[] {
  if (typeof raw !== "string" || !raw) return [];

  try {
    const entries = JSON.parse(raw);
    if (!Array.isArray(entries)) return [];

    return entries
      .map((entry) => {
        if (typeof entry !== "string") return "";
        try {
          const parsed = JSON.parse(entry);
          return stripHtml(String(parsed?.message ?? ""));
        } catch {
          return stripHtml(entry);
        }
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

/** Drop the "frappe.exceptions.ValidationError:" prefix from a traceback line. */
function fromException(exception: unknown): string {
  if (typeof exception !== "string" || !exception) return "";

  const firstLine = exception.split("\n").find((line) => line.trim()) || "";
  const match = firstLine.match(/^[\w.]*(?:Error|Exception|Exist|Found)\s*:\s*(.+)$/);
  return stripHtml(match ? match[1] : firstLine);
}

/**
 * The clearest message available for a failed request.
 *
 * `fallback` is only used when the server told us nothing usable.
 */
export function frappeErrorMessage(error: unknown, fallback: string): string {
  if (!error) return fallback;

  if (typeof error === "string") return stripHtml(error) || fallback;

  const err = error as {
    message?: unknown;
    exception?: unknown;
    exc_type?: unknown;
    _server_messages?: unknown;
    httpStatus?: unknown;
  };

  const fromServer = serverMessages(err._server_messages);
  if (fromServer.length) return fromServer.join(" ");

  const exceptionText = fromException(err.exception);
  if (exceptionText) return exceptionText;

  if (typeof err.message === "string" && err.message && err.message !== GENERIC) {
    return stripHtml(err.message);
  }

  // Nothing but a status code: name it, so the report is at least specific.
  if (err.exc_type) return `${String(err.exc_type)}: ${fallback}`;
  if (err.httpStatus) return `${fallback} (HTTP ${String(err.httpStatus)})`;

  return fallback;
}
