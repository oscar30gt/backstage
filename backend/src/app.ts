import express from "express";
import { cors } from "./middleware/cors.ts";
import { errorHandler, notFound } from "./middleware/errors.ts";
import { artistsRouter } from "./routes/artists/index.ts";
import { usersRouter } from "./routes/users/index.ts";

const app = express();
app.use(cors); // Preflight requests are answered here 
               // before the request reaches the route handler.

app.use(express.json());

// Routes
app.use("/api/users", usersRouter);
app.use("/api/artists", artistsRouter);
// app.use("/api/posts", postsRouter);
// app.use("/api/venues", venuesRouter);
// ...

// If we arrive here, the route does not exist. throw 404
app.use(notFound);

// Error handling middleware.
app.use(errorHandler);

export default app;