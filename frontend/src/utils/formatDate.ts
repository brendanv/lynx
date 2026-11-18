/**
 * Short dateline date: "Nov 3", or "Nov 3, 2024" when it isn't this year.
 * Dropping the current year leaves more room for the source beside it.
 */
export const formatShortDate = (
  date: Date | string | null | undefined,
  now: Date = new Date(),
): string | undefined => {
  if (!date) {
    return undefined;
  }
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) {
    return undefined;
  }
  return d.toLocaleDateString("en-US", {
    year: d.getFullYear() === now.getFullYear() ? undefined : "numeric",
    month: "short",
    day: "numeric",
  });
};
