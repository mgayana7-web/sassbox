import { createServer } from "node:http";
import { Server } from "socket.io";
import type { ClientToServerEvents, ServerToClientEvents } from "@sassbox/shared";
import { createApp } from "./app.js";

const server = createServer(createApp(process.env.MONGODB_URI));
new Server<ClientToServerEvents, ServerToClientEvents>(server, {
  cors: { origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173" },
});
server.listen(Number(process.env.PORT ?? 4000));
