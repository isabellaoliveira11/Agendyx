import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import Anthropic from "@anthropic-ai/sdk";

// Rota local /api/organizar: chama o Claude no servidor do Vite,
// assim a chave da API nunca vai para o navegador.
function claudeApi(env) {
  return {
    name: "agendyx-claude-api",
    configureServer(server) {
      server.middlewares.use("/api/organizar", async (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          return res.end();
        }
        let body = "";
        for await (const chunk of req) body += chunk;

        res.setHeader("Content-Type", "application/json");
        try {
          const { system, content } = JSON.parse(body);
          const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY || undefined });
          const response = await client.messages.create({
            model: env.CLAUDE_MODEL || "claude-sonnet-4-6",
            max_tokens: 1000,
            system,
            messages: [{ role: "user", content }],
          });
          const text = response.content
            .filter((b) => b.type === "text")
            .map((b) => b.text)
            .join("\n");
          res.end(JSON.stringify({ text }));
        } catch (err) {
          console.error("[api/organizar]", err?.message || err);
          res.statusCode = err?.status || 500;
          res.end(JSON.stringify({ error: err?.message || "erro" }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), tailwindcss(), claudeApi(env)],
  };
});
