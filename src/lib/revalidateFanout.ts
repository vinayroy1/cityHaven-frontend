// With several frontend replicas behind nginx, each one has its own ISR cache, and a browser's
// revalidate call lands on only one of them. That replica forwards the same request to its peers
// (FRONTEND_PEERS, comma-separated base URLs such as http://awasio-frontend-2:3000), so every
// replica drops the stale page. The header marks a forwarded call so peers do not forward it again.
const FANOUT_HEADER = "x-awasio-revalidate-fanout";

export async function fanOutRevalidate(request: Request, path: string, body: unknown) {
  if (request.headers.get(FANOUT_HEADER)) return;
  const peers = (process.env.FRONTEND_PEERS ?? "")
    .split(",")
    .map((p) => p.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  if (!peers.length) return;
  await Promise.allSettled(
    peers.map((peer) =>
      fetch(`${peer}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", [FANOUT_HEADER]: "1" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(3000),
      }),
    ),
  );
}
