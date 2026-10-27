import express from "express";
import { auth } from "./middleware/auth.ts";
import { cors } from "./middleware/cors.ts";
import { errorHandler, notFound } from "./middleware/errors.ts";
import { usersRouter } from "./routes/users/_index.ts";

const app = express();
app.use(cors); // First: preflight requests are answered here, before auth rejects them
app.use(express.json());

// Routes
app.use("/api", auth);
app.use("/api/users", usersRouter);

// If we arrive here, the route does not exist. throw 404
app.use(notFound);

// Error handling middleware.
app.use(errorHandler);

export default app;
