import { AuthShell } from "../AuthShell";
import { SetPassword } from "./SetPassword";

/** Where invitation and password-reset emails land: the client chooses their password here. */
export default function WelcomePage() {
  return (
    <AuthShell>
      <SetPassword />
    </AuthShell>
  );
}
