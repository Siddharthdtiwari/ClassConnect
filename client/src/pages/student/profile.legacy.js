
    document.addEventListener("DOMContentLoaded", function () {
      const avatarZone = document.getElementById("avatar-zone-click");
      const fileInput = document.getElementById("profile-picture-input");
      const profilePreview = document.getElementById("profile-preview");

      avatarZone.addEventListener("click", () => fileInput.click());

      fileInput.addEventListener("change", (event) => {
        const file = event.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (e) => { profilePreview.src = e.target.result; };
          reader.readAsDataURL(file);
        }
      });
    });
  