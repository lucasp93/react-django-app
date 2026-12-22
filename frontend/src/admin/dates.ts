/** Today as 2026-12-31. The server counts days in UTC. */
export const todayUtc = () => new Date().toISOString().slice(0, 10);
