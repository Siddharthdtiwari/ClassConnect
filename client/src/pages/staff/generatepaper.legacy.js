const __who = (() => { try { const x = JSON.parse(localStorage.getItem('th_session') || sessionStorage.getItem('th_session') || '{}'); return String(x.teacherId || x.id || x.userId || x.name || (x.user && (x.user.teacherId || x.user.id)) || 'u').replace(/[^A-Za-z0-9_-]/g, ''); } catch (e) { return 'u'; } })();
    function handleBatchChange(selectEl) {
      const option = selectEl.options[selectEl.selectedIndex];
      const batchName = option ? option.text : '';
      const subjectDropdown = document.getElementById('record-subject');
      if (typeof updateSubjectDropdowns !== 'undefined') {
        updateSubjectDropdowns([subjectDropdown], batchName);
      }
    }

    function handleAiBatchChange(selectEl) {
      const batchName = selectEl.value;
      const subjectDropdown = document.getElementById('ai-subject');
      if (typeof updateSubjectDropdowns !== 'undefined') {
        updateSubjectDropdowns([subjectDropdown], batchName);
      }
    }

    function showRecordMessage(message, type) {
      const box = document.getElementById('record-message-box');
      box.textContent = message;
      box.className = `p-3 rounded-lg text-center text-xs font-semibold ${
        type === 'success' 
          ? 'bg-[var(--gg)] text-brand-green border border-[var(--gt)]/20' 
          : 'bg-[var(--rg)] text-brand-red border border-[var(--rt)]/20'
      }`;
      box.classList.remove('hidden');
    }

    // EJS variables are passed down via data attributes on the body (or other elements)
    document.addEventListener("DOMContentLoaded", () => {
      // Create a hidden data container for our EJS variables to avoid IDE syntax errors
      const isEditMode = '<%= (typeof editTest !== 'undefined' && editTest) ? 'true' : 'false' %>' === 'true';

      if (isEditMode) {
        const batchSelect = document.getElementById('record-batchId');
        if (batchSelect.value) {
          handleBatchChange(batchSelect);
          const subjSelect = document.getElementById('record-subject');
          setTimeout(() => {
            if (subjSelect) subjSelect.value = subjSelect.dataset.prefill;
          }, 200);
        }
      } else {
        // Set default testDate to today
        const today = new Date(Date.now() + 19800000).toISOString().split('T')[0];
        const dateInput = document.getElementById('record-test-date');
        if (dateInput) dateInput.value = today;
      }

      // LocalStorage Persistence for AI Form Fields
      const formFields = [
        'ai-test-name', 'ai-batch', 'ai-subject', 'ai-time', 
        'ai-include-logo', 'ai-include-slanting',
        'ai-topic', 'ai-marks', 'ai-instructions', 'ai-context'
      ];

      // Restore values
      formFields.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          const savedVal = localStorage.getItem(`aiPaper_${__who}_${id}`);
          if (savedVal !== null) {
            if (el.type === 'checkbox') {
              el.checked = savedVal === 'true';
            } else {
              el.value = savedVal;
            }
          }
          // Save on change
          el.addEventListener('input', () => {
            const val = el.type === 'checkbox' ? el.checked : el.value;
            localStorage.setItem(`aiPaper_${__who}_${id}`, val);
          });
          el.addEventListener('change', () => {
            const val = el.type === 'checkbox' ? el.checked : el.value;
            localStorage.setItem(`aiPaper_${__who}_${id}`, val);
          });
        }
      });

      // Tab selectors
      const tabBotBtn = document.getElementById("tab-bot-btn");
      const tabSaveBtn = document.getElementById("tab-save-btn");
      const panelBot = document.getElementById("panel-bot");
      const panelSave = document.getElementById("panel-save");

      tabBotBtn.addEventListener("click", () => {
        tabBotBtn.className = "flex-1 pb-3 text-[12px] font-bold uppercase tracking-wider font-mono border-b-2 border-theme-pt text-theme-pt transition-all focus:outline-none";
        tabSaveBtn.className = "flex-1 pb-3 text-[12px] font-bold uppercase tracking-wider font-mono border-b-2 border-transparent text-theme-fdd hover:text-theme-fg transition-all focus:outline-none";
        panelBot.classList.remove("hidden");
        panelSave.classList.add("hidden");
      });

      tabSaveBtn.addEventListener("click", () => {
        tabSaveBtn.className = "flex-1 pb-3 text-[12px] font-bold uppercase tracking-wider font-mono border-b-2 border-theme-pt text-theme-pt transition-all focus:outline-none";
        tabBotBtn.className = "flex-1 pb-3 text-[12px] font-bold uppercase tracking-wider font-mono border-b-2 border-transparent text-theme-fdd hover:text-theme-fg transition-all focus:outline-none";
        panelSave.classList.remove("hidden");
        panelBot.classList.add("hidden");
      });

      // AI forms and chat refs
      const aiParameterForm = document.getElementById("ai-parameter-form");
      const aiContext = document.getElementById("ai-context");
      const aiSubject = document.getElementById("ai-subject");
      const aiTopic = document.getElementById("ai-topic");
      const aiMarks = document.getElementById("ai-marks");
      const aiInstructions = document.getElementById("ai-instructions");
      
      const botSetupArea = document.getElementById("bot-setup-area");
      const botRefineArea = document.getElementById("bot-refine-area");
      const chatMessages = document.getElementById("chat-messages");
      const chatLoader = document.getElementById("chat-bot-loader");
      const loaderText = document.getElementById("loader-text");

      const aiRefinementForm = document.getElementById("ai-refinement-form");
      const aiRefineInput = document.getElementById("ai-refine-input");
      const downloadPdfBtn = document.getElementById("download-pdf-btn");

      // Initialize TinyMCE right away
      tinymce.init({
        selector: '#tinymce-editor',
        height: '100%',
        plugins: 'table lists link image preview code',
        toolbar: 'undo redo | blocks | bold italic underline | alignleft aligncenter alignright alignjustify | bullist numlist | table image | removeformat | code',
        branding: false,
        promotion: false,
        valid_elements: '*[*]',
        valid_children: '+body[style]',
        content_style: `
          body {
            font-family: 'Times New Roman', Times, serif;
            background-color: #f3f4f6;
            margin: 0;
            padding: 20px;
          }
          .paper-container {
            background-color: #ffffff !important;
            position: relative !important;
            font-family: 'Times New Roman', Times, serif !important;
            color: #000 !important;
            line-height: 1.3 !important;
            min-height: 1122px !important;
            overflow: hidden !important;
            padding: 0 !important;
          }
          .paper-top-branding {
            display: block !important;
            margin: 10px 15px 0 15px !important;
            padding: 0 !important;
            border: none !important;
            position: relative !important;
            z-index: 2 !important;
          }
          .branding-image {
            width: 100% !important;
            max-height: 100px !important;
            object-fit: contain !important;
            display: block !important;
          }
          .paper-body {
            padding: 10px 15px !important;
            position: relative !important;
            z-index: 2 !important;
          }
          .paper-meta-row {
            display: flex !important;
            justify-content: space-between !important;
            margin-bottom: 12px !important;
            font-size: 12px !important;
            border-bottom: 1px solid #000 !important;
            padding-bottom: 8px !important;
            font-weight: 700 !important;
          }
          .section-title {
            font-family: 'Times New Roman', Times, serif !important;
            color: #000 !important;
            font-size: 13px !important;
            font-weight: 700 !important;
            text-transform: uppercase !important;
            margin: 12px 0 8px 0 !important;
            text-decoration: underline !important;
          }
          .question-list {
            margin: 0 !important;
            padding: 0 !important;
            list-style: none !important;
          }
          .question-item {
            margin-bottom: 10px !important;
            position: relative !important;
            font-size: 12px !important;
            page-break-inside: avoid !important;
          }
          .question-text {
            padding-right: 25px !important;
          }
          .question-text p {
            margin: 0 0 4px 0 !important;
          }
          .question-marks {
            position: absolute !important;
            top: 0 !important;
            right: 0 !important;
            font-weight: 700 !important;
            color: #000 !important;
            font-size: 12px !important;
          }
          .paper-body table {
            width: 100% !important;
            border-collapse: collapse !important;
            margin: 6px 0 !important;
          }
          .paper-body th, .paper-body td {
            border: 1px solid #000 !important;
            padding: 3px 6px !important;
            font-size: 12px !important;
          }
          .watermark {
            position: absolute !important;
            top: 0 !important; left: 0 !important; width: 100% !important; height: 100% !important;
            pointer-events: none !important;
            background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='350' height='200' viewBox='0 0 350 200'><text fill='rgba(75, 45, 132, 0.05)' font-family='Times New Roman' font-weight='bold' font-size='14' dy='12' transform='rotate(-30 175 100)' text-anchor='middle'>TUITION HUB EDUCATION CENTRE</text></svg>") !important;
            background-repeat: repeat !important;
            z-index: 1 !important;
          }
          .watermark-logo {
            position: absolute !important;
            top: 50% !important; left: 50% !important;
            transform: translate(-50%, -50%) !important;
            width: 400px !important; height: 400px !important;
            background-image: url("https://res.cloudinary.com/dcb40l6ou/image/upload/v1731653835/yep84k7z6k0yozh4sptd.png") !important;
            background-size: contain !important;
            background-repeat: no-repeat !important;
            background-position: center !important;
            opacity: 0.05 !important;
            pointer-events: none !important;
            z-index: 0 !important;
          }
        `,
        setup: function (editor) {
          editor.on('init', function () {
            if ('<%= (typeof editTest !== 'undefined' && editTest) ? 'true' : 'false' %>' === 'true') {
              const initialContentElement = document.getElementById('initial-html-content');
              if (initialContentElement) {
                const initialContent = initialContentElement.innerHTML;
                editor.setContent(initialContent);
              }
              
              const setupArea = document.getElementById("bot-setup-area");
              const refineArea = document.getElementById("bot-refine-area");
              if (setupArea) setupArea.classList.add("hidden");
              if (refineArea) refineArea.classList.remove("hidden");
            } else {
              // Restore editor content if it exists
              const savedContent = localStorage.getItem(`aiPaperContent_${__who}`);
              if (savedContent) {
                editor.setContent(savedContent);
              }
            }
          });
          editor.on('change', function () {
            // Save editor content on change
            localStorage.setItem(`aiPaperContent_${__who}`, editor.getContent());
          });
        }
      });

      // Helper to append messages to the RHS chat log
      function appendChatMessage(sender, text) {
        const msgDiv = document.createElement("div");
        msgDiv.className = "flex items-start gap-2.5 animate-fade-in";
        
        const avatar = sender === 'user' ? '' : '';
        const senderName = sender === 'user' ? 'You' : 'Paper Bot';
        const senderClass = sender === 'user' ? 'text-theme-lt' : 'text-theme-pt';
        const bubbleBg = sender === 'user' ? 'bg-theme-bgc' : 'bg-theme-bgc/60';
        
        msgDiv.innerHTML = `
          <div class="w-7 h-7 rounded-full bg-gradient-to-tr ${sender === 'user' ? 'from-theme-lt to-purple-500' : 'from-theme-p to-theme-pt'} flex items-center justify-center text-white text-xs font-bold shadow-md shrink-0">
            ${avatar}
          </div>
          <div class="flex flex-col w-full max-w-[280px] p-3 border border-theme-bd ${bubbleBg} rounded-r-xl rounded-bl-xl shadow-sm">
            <div class="flex items-center space-x-2">
              <span class="text-[12px] font-bold ${senderClass} font-mono">${senderName}</span>
              <span class="text-[12px] font-medium text-theme-fdd font-mono">just now</span>
            </div>
            <p class="text-xs font-normal py-1.5 text-theme-fg leading-relaxed">${String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>
          </div>
        `;
        
        chatMessages.appendChild(msgDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;
      }

      // Initial generation form submit
      aiParameterForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const contextText = aiContext.value.trim();
        if (!contextText) return;

        botSetupArea.classList.add("pointer-events-none");
        botSetupArea.style.opacity = "0.5";
        
        loaderText.textContent = "Generating question paper...";
        chatLoader.classList.remove("hidden");
        chatMessages.scrollTop = chatMessages.scrollHeight;

        const batchName = document.getElementById("ai-batch").value;
        const testName = document.getElementById("ai-test-name").value;
        const time = document.getElementById("ai-time").value;
        const includeLogo = document.getElementById("ai-include-logo").checked;
        const includeSlanting = document.getElementById("ai-include-slanting").checked;

        try {
          const res = await fetch("/api/ai/generate_paper", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"},
            body: JSON.stringify({
              contextText,
              batchName,
              subject: aiSubject.value,
              testName,
              time,
              testDate: document.getElementById("record-test-date").value,
              totalMarks: aiMarks.value,
              instructions: aiInstructions.value,
              includeLogo,
              includeSlanting
            })
          });

          const data = await res.json();
          chatLoader.classList.add("hidden");

          if (data.success) {
            appendChatMessage('user', `Generate a ${aiMarks.value} marks question paper for ${aiSubject.value}.`);
            appendChatMessage('bot', `I've successfully generated your question paper! You can view and edit the text directly on the canvas to the left. If you need any adjustments, type them in the box below.`);

            botSetupArea.classList.add("hidden");
            botRefineArea.classList.remove("hidden");
            
            // Prefill side form parameters
            document.getElementById('record-test-name').value = testName;
            document.getElementById('record-total-marks').value = aiMarks.value || 100;
            document.getElementById('record-topic').value = aiTopic ? aiTopic.value : "General";

            if (tinymce.get("tinymce-editor")) {
              tinymce.get("tinymce-editor").setContent(data.html);
            }
          } else {
            alert(data.message || "Failed to generate paper.");
            botSetupArea.classList.remove("pointer-events-none");
            botSetupArea.style.opacity = "1";
          }
        } catch (err) {
          console.error(err);
          alert("Error generating question paper.");
          chatLoader.classList.add("hidden");
          botSetupArea.classList.remove("pointer-events-none");
          botSetupArea.style.opacity = "1";
        }
      });

      // Follow-up chat refinement form submit
      aiRefinementForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const refinePrompt = aiRefineInput.value.trim();
        if (!refinePrompt) return;

        let currentHtml = "";
        if (tinymce.get("tinymce-editor")) {
          currentHtml = tinymce.get("tinymce-editor").getContent();
        }

        aiRefineInput.disabled = true;
        const submitBtn = aiRefinementForm.querySelector("button[type='submit']");
        submitBtn.disabled = true;

        loaderText.textContent = "AI is modifying document...";
        chatLoader.classList.remove("hidden");
        chatMessages.scrollTop = chatMessages.scrollHeight;

        try {
          const res = await fetch("/api/ai/generate_paper", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"},
            body: JSON.stringify({
              currentHtml,
              refinePrompt,
              subject: aiSubject.value,
              topic: aiTopic.value,
              totalMarks: aiMarks.value
            })
          });

          const data = await res.json();
          chatLoader.classList.add("hidden");
          aiRefineInput.disabled = false;
          submitBtn.disabled = false;

          if (data.success) {
            appendChatMessage('user', refinePrompt);
            appendChatMessage('bot', `I've updated the question paper on the LHS editor based on your prompt: "${refinePrompt}".`);
            aiRefineInput.value = "";

            if (tinymce.get("tinymce-editor")) {
              tinymce.get("tinymce-editor").setContent(data.html);
            }
          } else {
            alert(data.message || "Failed to refine paper.");
          }
        } catch (err) {
          console.error(err);
          alert("Error refining question paper.");
          chatLoader.classList.add("hidden");
          aiRefineInput.disabled = false;
          submitBtn.disabled = false;
        }
      });

      // PDF options
      function getPdfOptions() {
        return {
          margin: 15,
          filename: 'question-paper.pdf',
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };
      }

      // Download PDF
      downloadPdfBtn.addEventListener("click", () => {
        if (tinymce.get("tinymce-editor")) {
          const content = tinymce.get("tinymce-editor").getContent();
          const opt = getPdfOptions();
          html2pdf().from(content).set(opt).save();
        }
      });

      // Preview PDF
      const previewPdfBtn = document.getElementById("preview-pdf-btn");
      previewPdfBtn.addEventListener("click", async () => {
        if (tinymce.get("tinymce-editor")) {
          const content = tinymce.get("tinymce-editor").getContent();
          const opt = getPdfOptions();
          
          const originalText = previewPdfBtn.innerHTML;
          previewPdfBtn.disabled = true;
          previewPdfBtn.innerHTML = `<span>Loading...</span>`;
          
          try {
            const pdfBlob = await html2pdf().from(content).set(opt).output('blob');
            const blobUrl = URL.createObjectURL(pdfBlob);
            window.open(blobUrl, '_blank');
          } catch (err) {
            console.error(err);
            alert("Failed to preview PDF.");
          } finally {
            previewPdfBtn.disabled = false;
            previewPdfBtn.innerHTML = originalText;
          }
        }
      });

      // Create Test Record Form Submit
      document.getElementById("create-test-form").addEventListener("submit", async function(e) {
        e.preventDefault();

        if (!tinymce.get("tinymce-editor")) {
          alert("Editor error. Cannot save.");
          return;
        }

        const submitBtn = document.getElementById("submit-record-btn");
        const originalText = submitBtn.innerHTML;
        submitBtn.disabled = true;
        submitBtn.innerHTML = `<span>Saving Record...</span>`;

        const content = tinymce.get("tinymce-editor").getContent();

        try {
          const formData = new FormData(this);
          formData.append("htmlContent", content);

          const mode = this.dataset.mode;
          const testId = this.dataset.testid;
          const url = mode === 'edit' ? '/teacher/edit_test/' + testId : '/teacher/add_test';

          const res = await fetch(url, {
            method: "POST",
            body: formData});

          const result = await res.json();

          if (result.success) {
            showRecordMessage(result.message, "success");
            setTimeout(() => {
              window.location.href = "/teacher/manage_tests";
            }, 1200);
          } else {
            showRecordMessage(result.message, "error");
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalText;
          }
        } catch (err) {
          console.error(err);
          showRecordMessage("Network Error: Failed to create test record.", "error");
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalText;
        }
      });

    });
  