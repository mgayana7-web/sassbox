import { createServer } from "node:http";
import { createApp } from "./app.js";

if (process.env.NODE_ENV === "production") {
  if (!process.env.MONGODB_URI?.trim()) throw Error("Set MONGODB_URI");
  const origin = new URL(process.env.CLIENT_ORIGIN || "");
  if (origin.protocol !== "https:" || origin.origin !== process.env.CLIENT_ORIGIN)
    throw Error("Set CLIENT_ORIGIN to the exact HTTPS origin");
}
const app = createApp(process.env.MONGODB_URI);
const server = createServer(app);
app.io.attach(server);
server.listen(Number(process.env.PORT ?? 4000));
