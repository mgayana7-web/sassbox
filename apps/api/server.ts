import { createServer } from "node:http";
import { createApp } from "./app.js";

const app = createApp(process.env.MONGODB_URI);
const server = createServer(app);
app.io.attach(server);
server.listen(Number(process.env.PORT ?? 4000));
