import { AdminGate } from "./features/auth/AdminGate.js";
import { AdminShell } from "./features/shell/AdminShell.js";

export function App() {
  return (
    <AdminGate>
      {(session, signOut) => <AdminShell session={session} onSignOut={signOut} />}
    </AdminGate>
  );
}
