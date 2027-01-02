document.addEventListener("DOMContentLoaded", () => {
  const studentBatchName = "<%= studentStandard %>";
  const currentSubject = "<%= subject %>";
  const filtersDiv = document.getElementById("subject-filters");
  const subjects = typeof getSubjectsForBatch !== 'undefined' ? getSubjectsForBatch(studentBatchName) : [];
  let html = `<a href="/student/take_test?subject=overall" class="tab-pill ${currentSubject === 'overall' ? 'active' : ''}">Overall</a>`;
  subjects.forEach(sub => {
    const isActive = currentSubject === sub ? 'active' : '';
    html += `<a href="/student/take_test?subject=${encodeURIComponent(sub)}" class="tab-pill ${isActive}">${String(sub).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</a>`;
  });
  filtersDiv.innerHTML = html;
});
