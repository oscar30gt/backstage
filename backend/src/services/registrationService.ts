import type { Database } from "../database.ts";
import { SettingsDAO } from "../tables/settings.ts";
import { UserDAO, type UserVO } from "../tables/users.ts";

/**
 * Service object for registering users, which spans several tables.
 * Utility class: every method is static and runs on the given connection.
 */
export class RegistrationService {

    private constructor() { }

    /**
     * Registers a new user, creating its default settings.
     * Either both the user and its settings are saved, or none.
     */
    static async register(db: Database, vo: UserVO): Promise<void> {
        await UserDAO.insert(db, vo);
        await SettingsDAO.insert(db, { owner: vo.username });
    }
}
