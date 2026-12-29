/** Largest absolute changes in focus time by tag, in seconds. */
export function significantTagChanges(current: Map<string, number>, previous: Map<string, number>) {
  const changes = [...new Set([...current.keys(), ...previous.keys()])].map((tag) => ({
    tag, delta: (current.get(tag) ?? 0) - (previous.get(tag) ?? 0),
  }));
  return {
    improvement: changes.filter((change) => change.delta > 0).sort((a, b) => b.delta - a.delta || a.tag.localeCompare(b.tag))[0] ?? null,
    decline: changes.filter((change) => change.delta < 0).sort((a, b) => a.delta - b.delta || a.tag.localeCompare(b.tag))[0] ?? null,
  };
}

export const chartTooltipStyle = {
  fontSize: 12, backgroundColor: "var(--card)", border: "1px solid var(--border)",
  borderRadius: 12, color: "var(--foreground)",
};
export const chartCursor = { fill: "var(--muted)", opacity: 0.5 };
