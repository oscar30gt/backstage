import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../../../../../components/buttons/button";
import { FormError } from "../../../../../components/forms/formError";
import { Account } from "../../../../../lib/account";
import { errorMessage } from "../../../../login/flow";

/**
 * Deletes the logged in account straight away (no confirmation yet) and goes to the home page.
 */
export function DeleteAccountButton() {
    const router = useRouter();
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState("");

    async function deleteAccount() {
        setDeleting(true);
        setError("");
        try {
            await Account.delete();
            router.push("/");
        } catch (e) {
            setError(errorMessage(e));
            setDeleting(false);
        }
    }

    return <div>
        <Button
            label={deleting ? "Deleting account..." : "Delete account"}
            style="primary"
            size="medium"
            icon="trash"
            destructive
            disabled={deleting}
            onClick={deleteAccount}
        />
        <FormError message={error} />
    </div>;
}
