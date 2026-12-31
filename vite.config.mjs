import { gameService } from "./race-server.mjs";
function mount(server) {
  const api = gameService(
    process.env.APEX_TEST_DB === "memory" ? ":memory:" : undefined,
  );
  server.middlewares.use(api.middleware);
  server.httpServer?.once("close", () => api.close());
}
export default {
  server: {
    watch: { ignored: ["**/.apex-data/**"] },
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/.apex-data/**",
        "**/*.sqlite*",
      ],
    },
  },
  // The production API ships as one file without node_modules.
  ssr: { noExternal: true },
  plugins: [
    {
      name: "apex-sessions",
      configureServer: mount,
      configurePreviewServer: mount,
    },
  ],
};
