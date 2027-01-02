const SubjectConfig = {
  default: ['English', 'Maths', 'Science', 'Social Science', 'Hindi', 'Marathi', 'Other'],
  '5th': ['English', 'Maths', 'Environmental Studies 1', 'Environmental Studies 2', 'Hindi', 'Marathi', 'Other'],
  '6th-8th': ['English', 'Maths', 'Science', 'History', 'Geography', 'Civics', 'Hindi', 'Marathi', 'Other'],
  '9th-10th': ['English', 'Maths I', 'Maths II', 'Science I', 'Science II', 'History', 'Political Science', 'Geography', 'Hindi', 'Marathi', 'Other']
};

// Works out the class from a batch name such as "Class 9", "9th", "9th Std", "Std IX", "Standard 10 (Morning)".
// Only a whole number or a whole roman numeral counts, so names like "Mix", "Revision" or "Maths Express" are not mistaken for a class.
const ROMAN_CLASS = { v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10 };
function classNumberFromBatchName(batchName) {
  const name = String(batchName || '').toLowerCase();
  const num = name.match(/(?:^|[^a-z0-9])(\d{1,2})\s*(?:st|nd|rd|th)?(?![a-z0-9])/);
  if (num) return parseInt(num[1], 10);
  const words = name.split(/[^a-z]+/).filter(Boolean);
  for (const w of words) if (ROMAN_CLASS[w]) return ROMAN_CLASS[w];
  return null;
}

function getSubjectsForBatch(batchName) {
  if (!batchName) return SubjectConfig.default;
  const n = classNumberFromBatchName(batchName);
  if (n === 5) return SubjectConfig['5th'];
  if (n >= 6 && n <= 8) return SubjectConfig['6th-8th'];
  if (n === 9 || n === 10) return SubjectConfig['9th-10th'];
  return SubjectConfig.default;
}

function updateSubjectDropdowns(dropdowns, batchName) {
  const subjects = getSubjectsForBatch(batchName);
  const optionsHtml = `<option value="" disabled selected>Select Subject...</option>` +
    subjects.map(s => `<option value="${s}">${s}</option>`).join('');

  dropdowns.forEach(dropdown => {
    // preserve value if it exists in new options
    const prevVal = dropdown.value;
    dropdown.innerHTML = optionsHtml;

    if (prevVal && subjects.includes(prevVal)) {
      dropdown.value = prevVal;
    } else {
      dropdown.value = '';
    }
  });
}

// Helper to generate the options HTML directly (useful when creating new elements)
function getSubjectOptionsHtml(batchName) {
  const subjects = getSubjectsForBatch(batchName);
  return `<option value="" disabled selected>Select Subject...</option>` +
    subjects.map(s => `<option value="${s}">${s}</option>`).join('');
}
