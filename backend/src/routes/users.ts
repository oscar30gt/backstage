import { randomUUID } from "node:crypto";
import { Router } from "express";
import { Database } from "../lib/database.ts";
import { UserDAO, type UserVO } from "../tables/users.ts";
import { RegistrationService } from "../services/registrationService.ts";

export const usersRouter = Router();

usersRouter.get("/", async (req, res) => {
    res.json(await Database.asUser(res.locals.userId, db => UserDAO.findAll(db)));
});

usersRouter.get("/:username", async (req, res) => {
    const user = await Database.asUser(res.locals.userId, db => UserDAO.findByUsername(db, req.params.username));
    if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
    }
    res.json(user);
});

/** Registers a user. Registration is faked: it acts as a new random auth id, which becomes the user's authId */
usersRouter.post("/", async (req, res) => {
    const { username, name, profilePic = null } = req.body ?? {};
    if (!username || !name) {
        res.status(400).json({ error: "username and name are required" });
        return;
    }
    const authId = randomUUID();
    const vo: UserVO = { username, name, profilePic, authId };
    await Database.asUser(authId, db => RegistrationService.register(db, vo));
    res.status(201).json(vo);
});
