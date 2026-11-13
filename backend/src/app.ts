import express from "express";
import { cors } from "./middleware/cors.ts";
import { errorHandler, notFound } from "./middleware/errors.ts";
import { artistsRouter } from "./routes/artists/index.ts";
import { commentsRouter } from "./routes/comments/index.ts";
import { datesRouter } from "./routes/dates/index.ts";
import { postsRouter } from "./routes/posts/index.ts";
import { reportsRouter } from "./routes/reports/index.ts";
import { searchRouter } from "./routes/search/index.ts";
import { usersRouter } from "./routes/users/index.ts";
import { venuesRouter } from "./routes/venues/index.ts";

const app = express();
app.use(cors); // Preflight requests are answered here 
               // before the request reaches the route handler.

app.use(express.json());

// Routes
app.use("/api/users", usersRouter);
app.use("/api/artists", artistsRouter);
app.use("/api/posts", postsRouter);
app.use("/api/venues", venuesRouter);
app.use("/api/dates", datesRouter);
app.use("/api/comments", commentsRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/search", searchRouter);

// If we arrive here, the route does not exist. throw 404
app.use(notFound);

// Error handling middleware.
app.use(errorHandler);

export default app;