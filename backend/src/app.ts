import express from "express";
import { auth } from "./middleware/auth.ts";
import { cors } from "./middleware/cors.ts";
import { errorHandler, notFound } from "./middleware/errors.ts";
import { usersRouter } from "./routes/users/_index.ts";

const app = express();
app.use(cors); // First: preflight requests are answered here, before auth rejects them
app.use(express.json());
app.use("/api", auth);
app.use("/api/users", usersRouter);
app.use(notFound);
app.use(errorHandler);

export default app;
