import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import express from "express";
import { createApp } from "./app.js";

if (process.env.NODE_ENV === "production") {
  if (!process.env.MONGODB_URI?.trim()) throw Error("Set MONGODB_URI");
  const origin = new URL(process.env.CLIENT_ORIGIN || "");
  if (origin.protocol !== "https:" || origin.origin !== process.env.CLIENT_ORIGIN)
    throw Error("Set CLIENT_ORIGIN to the exact HTTPS origin");
}
const app = createApp(process.env.MONGODB_URI);
if (process.env.SERVE_WEB === "true") {
  const dist = fileURLToPath(new URL("../web/dist/", import.meta.url));
  app.use((_req, res, next) => {
    res.set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    next();
  });
  app.use(express.static(dist, { redirect: false }));
  app.get(["/signup", "/signup/:genre", "/signin", "/g/*path", "/history", "/friends"],
    (_req, res) => res.sendFile("index.html", { root: dist }));
}
const server = createServer(app);
app.io.attach(server);
server.listen(Number(process.env.PORT ?? 4000));
