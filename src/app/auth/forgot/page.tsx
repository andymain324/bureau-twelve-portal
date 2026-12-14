import { AuthShell } from "../AuthShell";
import { ForgotForm } from "./ForgotForm";

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Forgotten your password?">
      <ForgotForm />
    </AuthShell>
  );
}
