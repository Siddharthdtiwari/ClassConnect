import { Outlet } from "react-router-dom";
import { DialogProvider } from "./dialogs";

// Each student page carries its own banner (as on the website); this only provides shared dialogs.
export default function StudentLayout() {
  return (
    <DialogProvider>
      <div role="main" style={{ display: "contents" }}><Outlet /></div>
    </DialogProvider>
  );
}
