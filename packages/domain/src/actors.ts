export function agentActor(name: string): string {
  const label = name
    // eslint-disable-next-line no-control-regex -- control characters are refused on purpose
    .replace(/[\u0000-\u001f\u007f<>]/g, "")
    .trim()
    .slice(0, 40);
  return `agent:${label || "agent"}`;
}

export function actorName(actor: string): string {
  if (actor === "human") return "a person";
  if (actor === "agent") return "an agent";
  return actor.startsWith("agent:") ? actor.slice("agent:".length) : actor;
}
