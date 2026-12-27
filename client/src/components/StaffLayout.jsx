import { Outlet } from "react-router-dom";
import { DialogProvider } from "./dialogs";

// Pages ported from the website carry their own sidebar and shell (so the DOM matches the old site exactly);
// the layout only provides the shared dialogs/toasts and re-mounts pages when the academic year changes.
export default function StaffLayout() {
  return (
    <DialogProvider>
      <Outlet />
    </DialogProvider>
  );
}
