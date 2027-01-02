              const container = document.getElementById('subjects-container') || document.createElement('div'); // not on screen while the list reloads
              const selectedBatchName = container.dataset.batchName;
              const selectedBatchId = container.dataset.batchId;
              let batchesList, syllabusMap, studentProgressMap;
              try {
                batchesList = JSON.parse(container.dataset.batches || "[]");
                syllabusMap = JSON.parse(container.dataset.syllabus || "{}");
                studentProgressMap = JSON.parse(container.dataset.studentProgress || "{}");
              } catch (err) {
                console.error("Failed to parse syllabus tracker data:", err);
                batchesList = [];
                syllabusMap = {};
                studentProgressMap = {};
              }

              let batchesToRender = selectedBatchId === 'all' 
                ? batchesList 
                : [{ id: selectedBatchId, name: selectedBatchName }];

              let allSubjectsSet = new Set();
              
              function getBaseSubject(subject) {
                if (subject.startsWith('Maths')) return 'Maths';
                if (subject.startsWith('Science')) return 'Science';
                if (subject.startsWith('Environmental Studies')) return 'Environmental Studies';
                if (['History', 'Geography', 'Civics', 'Political Science', 'Social Science'].includes(subject)) return 'Social Science';
                return subject;
              }
              
              batchesToRender.forEach(batch => {
                const subjects = getSubjectsForBatch(batch.name);
                
                let batchContainerHtml = `<div class="batch-section w-full" id="batch-section-${batch.id}">`;
                batchContainerHtml += `<div class="grid grid-cols-1 gap-6" id="batch-subjects-${batch.id}">`;
                
                let subjectCardsHtml = '';
                subjects.forEach(subject => {
                  allSubjectsSet.add(getBaseSubject(subject));
                  const batchSyllabus = syllabusMap[batch.id] || {};
                  const subjectData = batchSyllabus[subject] || {};
                  const statuses = subjectData.chapterStatuses || {};
                  const totalChapters = subjectData.totalChapters || 10;
                  
                  let gridHtml = '';
                  for (let i = 1; i <= totalChapters; i++) {
                    const status = statuses[i.toString()] || 'incomplete';
                    
                    let displayContent = i;
                    if (status === 'completed') displayContent = `${i} ✓`;
                    
                    gridHtml += `
                      <div 
                        class="chapter-pill status-${status}" 
                        data-batch="${batch.id}"
                        data-subject="${escapeHtml(subject)}" 
                        data-chapter="${i}" 
                        data-status="${status}"
                        ondblclick="if(!window.matchMedia('(pointer: coarse)').matches)toggleStatus(this)"
                        onclick="if(window.matchMedia('(pointer: coarse)').matches)toggleStatus(this)"
                        title="Chapter ${i}"
                      >
                        ${displayContent}
                      </div>
                    `;
                  }

                  // Per-student breakdown: who's actually revised what, not just what's been taught.
                  const studentRows = (studentProgressMap[batch.id] && studentProgressMap[batch.id][subject]) || [];
                  const cardId = `progress-${batch.id}-${subject.replace(/\s+/g, '_')}`;

                  let studentRowsHtml = '';
                  studentRows.forEach(s => {
                    const pct = s.total > 0 ? Math.round((s.completed / s.total) * 100) : 0;
                    const rowId = `${cardId}-${s.studentId}`;
                    let chapterGridHtml = '';
                    for (let i = 1; i <= totalChapters; i++) {
                      const st = (s.chapterStatuses && s.chapterStatuses[i.toString()]) || 'incomplete';
                      chapterGridHtml += `<div class="chapter-pill chapter-pill-sm status-${st}" title="Chapter ${i}">${st === 'completed' ? i + ' ✓' : i}</div>`;
                    }
                    studentRowsHtml += `
                      <div class="student-progress-row">
                        <div class="student-progress-summary" onclick="toggleStudentChapters('${rowId}')">
                          <span class="student-progress-name">${escapeHtml(s.studentName)}</span>
                          <span class="student-progress-bar-track">
                            <span class="student-progress-bar-fill" style="width:${pct}%"></span>
                          </span>
                          <span class="student-progress-pct">${s.completed}/${s.total} (${pct}%)</span>
                        </div>
                        <div class="student-progress-chapters hidden" id="${rowId}">
                          <div class="flex flex-wrap gap-2 mt-2">${chapterGridHtml}</div>
                        </div>
                      </div>
                    `;
                  });

                  subjectCardsHtml += `
                    <div class="stat-card subject-card" data-subject="${escapeHtml(subject)}">
                      <div class="flex justify-between items-center mb-6">
                        <h2 class="text-xl font-bold font-mono tracking-tight" style="color: var(--fg);">${escapeHtml(batch.name)} - ${escapeHtml(subject)}</h2>
                        <div class="flex items-center gap-2">
                          <button aria-label="Remove one chapter" onclick="updateChapterCount(this, '${batch.id}', this.closest('.subject-card').dataset.subject, 'remove')" class="w-8 h-8 rounded-full bg-theme-bg2 border border-theme-bd flex items-center justify-center text-theme-fg hover:bg-red-500 hover:text-white transition-colors disabled:opacity-50" ${totalChapters <= 1 ? 'disabled' : ''}>
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 12H4"></path></svg>
                          </button>
                          <button aria-label="Add one chapter" onclick="updateChapterCount(this, '${batch.id}', this.closest('.subject-card').dataset.subject, 'add')" class="w-8 h-8 rounded-full bg-theme-bg2 border border-theme-bd flex items-center justify-center text-theme-fg hover:bg-emerald-500 hover:text-white transition-colors">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
                          </button>
                        </div>
                      </div>
                      <div class="text-[12px] font-mono font-bold uppercase tracking-widest text-theme-fdd mb-2">Taught in Class</div>
                      <div class="flex flex-wrap gap-3 mb-6">
                        ${gridHtml}
                      </div>
                      <button class="student-progress-toggle" onclick="toggleStudentProgress('${cardId}')">
                        <span class="text-[12px] font-mono font-bold uppercase tracking-widest text-theme-fdd">Student Progress (${studentRows.length})</span>
                        <svg class="w-4 h-4 text-theme-fdd" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                      </button>
                      <div class="student-progress-list hidden" id="${cardId}">
                        ${studentRowsHtml || '<div class="text-xs text-theme-fdd py-2">No students found for this batch.</div>'}
                      </div>
                    </div>
                  `;
                });
                
                batchContainerHtml += subjectCardsHtml + `</div></div>`;
                container.insertAdjacentHTML('beforeend', batchContainerHtml);
              });

              // Populate subject dropdown
              const subjectFilter = document.getElementById('subjectFilter');
              if (subjectFilter) {
                Array.from(allSubjectsSet).sort().forEach(subj => {
                  subjectFilter.insertAdjacentHTML('beforeend', `<option value="${subj}">${subj}</option>`);
                });
              }

              function filterSubjects(baseSubject) {
                document.querySelectorAll('.batch-section').forEach(batchSection => {
                  let hasVisible = false;
                  batchSection.querySelectorAll('.subject-card').forEach(card => {
                    if (baseSubject === 'all' || getBaseSubject(card.dataset.subject) === baseSubject) {
                      card.style.display = 'block';
                      hasVisible = true;
                    } else {
                      card.style.display = 'none';
                    }
                  });
                  batchSection.style.display = hasVisible ? 'block' : 'none';
                });
              }

              function updateChapterCount(btn, batchId, subject, action) {
                if (btn.disabled) return;
                btn.disabled = true;
                btn.style.opacity = '0.5';
                fetch('/api/syllabus/update_count', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ batchId: batchId, subject: subject, action: action })
                })
                .then(res => res.json())
                .then(data => {
                  if (data.success) {
                    window.location.reload();
                  } else {
                    alert('Error updating chapters.');
                    btn.disabled = false;
                    btn.style.opacity = '';
                  }
                })
                .catch(err => {
                  console.error('Error updating count:', err);
                  btn.disabled = false;
                  btn.style.opacity = '';
                });
              }

              function toggleStudentProgress(cardId) {
                document.getElementById(cardId).classList.toggle('hidden');
              }

              function toggleStudentChapters(rowId) {
                document.getElementById(rowId).classList.toggle('hidden');
              }

              // Status Toggle Logic
              function toggleStatus(element) {
                const batchId = element.dataset.batch;
                const subject = element.dataset.subject;
                const chapterNo = element.dataset.chapter;
                let currentStatus = element.dataset.status;
                
                // Cycle: incomplete -> completed -> incomplete
                let newStatus = 'incomplete';
                let displayContent = chapterNo;

                if (currentStatus === 'incomplete') {
                  newStatus = 'completed';
                  displayContent = `${chapterNo} ✓`;
                }

                // Optimistic UI Update
                element.className = `chapter-pill status-${newStatus}`;
                element.dataset.status = newStatus;
                element.innerHTML = displayContent;
                
                // Add a small bounce animation effect
                element.style.transform = 'scale(1.15)';
                setTimeout(() => { element.style.transform = ''; }, 150);

                // Save to Backend
                fetch('/api/syllabus/update', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json'
                  },
                  body: JSON.stringify({
                    batchId: batchId,
                    subject: subject,
                    chapterNo: chapterNo,
                    status: newStatus
                  })
                })
                .then(res => res.json())
                .then(data => {
                  if (!data.success) {
                    console.error('Failed to update status', data.message);
                  }
                })
                .catch(err => console.error('Error saving status:', err));
              }
            