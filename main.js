import http, { get } from "node:http";
import EventEmitter from "node:events";
import fs from "node:fs";
import Handlebars from "handlebars";
import handler from "./tasks/handler.js";
import pool, { withTransaction } from "./db.js";
import basicauth from "./auth/basicauth.js";

const dashboardTemplate = Handlebars.compile(
  fs.readFileSync(
    new URL("./templates/dashboard.hbs", import.meta.url),
    "utf8",
  ),
);

const hostname = "127.0.0.1";
const port = 3000;

const eventEmitter = new EventEmitter();

eventEmitter.on("handle", async (d) => {
  const { executionId } = d;
  try {
    const res = await handler(d);
    await pool.query(
      "UPDATE task_executions SET status = 'success', result = $1 WHERE id = $2",
      [JSON.stringify(res), executionId],
    );
  } catch (err) {
    await pool.query(
      "UPDATE task_executions SET status = 'error', result = $1 WHERE id = $2",
      [JSON.stringify({ message: err.message, stack: err.stack }), executionId],
    );
  }
});

const server = http.createServer(async (req, res) => {
  const url = req.url;

  if (url === "/dashboard" && req.method === "GET") {
    const isAuthenticated = basicauth(req, res);
    if (!isAuthenticated) {
      return;
    }

    const { rows } = await pool.query(
      "SELECT id, timestamp, webhook_id, status, result FROM task_executions ORDER BY timestamp DESC LIMIT 100",
    );
    const executions = rows.map((r) => ({
      ...r,
      timestamp: new Date(r.timestamp).toISOString(),
      result: r.result ? JSON.stringify(r.result, null, 2) : null,
    }));
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/html");
    res.end(dashboardTemplate({ executions }));
    return;
  }

  if (url.startsWith("/webhook/") && req.method == "POST") {
    const webhookId = url.slice("/webhook/".length);

    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
    });
    req.on("end", async () => {
      const parsed = JSON.parse(body);
      const { rows } = await pool.query(
        "INSERT INTO task_executions (webhook_id, body) VALUES ($1, $2) RETURNING id",
        [webhookId, JSON.stringify(parsed)],
      );
      const executionId = rows[0].id;
      eventEmitter.emit("handle", {
        data: parsed,
        key: webhookId,
        executionId,
      });
      res.statusCode = 200;
      res.setHeader("Content-Type", "text/plain");
      res.end("Thanks!");
    });
  }
});

server.listen(port, hostname, () => {
  console.log(`Server running at http://${hostname}:${port}/`);
});
