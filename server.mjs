// Production race API. Caddy serves dist/, terminates HTTPS and proxies here.
import { createServer } from "node:http";
import { gameService } from "./race-server.mjs";
const api = gameService(process.env.APEX_DATA || ".apex-data", true);
const server = createServer((req, res) =>
  api.middleware(req, res, () => {
    res.statusCode = 404;
    res.end();
  }),
);
// Loopback only, because this server trusts the proxy's client address.
server.listen(Number(process.env.PORT) || 3100, "127.0.0.1", () =>
  console.log("Apex race API ready on port", server.address().port),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => {
    server.close(() => api.close());
    server.closeAllConnections();
  });
