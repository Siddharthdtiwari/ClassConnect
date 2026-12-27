    document.addEventListener("DOMContentLoaded", () => {
      const editForm = document.getElementById("edit-teacher-form");
      const messageBox = document.getElementById("message-box");

      function showMessage(message, type = "success") {
        messageBox.textContent = message;
        messageBox.className = `mt-6 p-4 rounded-xl text-center text-xs font-semibold ${
          type === "success"
            ? "bg-[var(--gg)] text-brand-green border border-[var(--gt)]/20"
            : "bg-[var(--rg)] text-brand-red border border-[var(--rt)]/20"
        }`;
        messageBox.classList.remove("hidden");
        setTimeout(() => {
          messageBox.classList.add("hidden");
        }, 3000);
      }

      editForm.addEventListener("submit", (e) => {
        showMessage("Teacher profile updated successfully!");
      });
    });
  