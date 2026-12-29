"""Batch-port every staff page: markup -> React component, page script -> <name>.legacy.js run by src/legacy.js."""
import re, subprocess, sys, os
PAGES = [
 ('bulk_add_students','BulkAddStudents','/staff/students/bulk-add','batches, students'),
 ('view_profile','StudentProfile','/staff/students/:id','absentDays, attendancePercentage, insight, presentDays, recentFees, recentScores, scoreData, scoreLabels, student, studentRank, syllabusProgress, totalDays'),
 ('edit_profile','StudentEdit','/staff/students/:id/edit','batches, student'),
 ('manage_fees','Fees','/staff/fees','batches, months, naReasons, report, students'),
 ('bulk_fees','BulkFees','/staff/fees/bulk','feeMap, months, naReasons, selectedYear, users, years'),
 ('revenue_report','Revenue','/staff/fees/revenue','averageRevenue, methodStats, monthlyRevenue, months, paymentCount, recentPayments, selectedYear, standardStats, totalRevenue, years'),
 ('fee_defaulters','FeeDefaulters','/staff/fees/defaulters','defaulters, effectiveMonths, headerUrl, monthData, selectedYear, selectedYearStr, years'),
 ('manage_tests','Tests','/staff/tests','batches, byClass, tests'),
 ('bulk_tests','BulkTests','/staff/tests/bulk','batches, scored, tests'),
 ('manage_score','Scores','/staff/scores','batches'),
 ('bulk_marks','BulkMarks','/staff/scores/bulk','batches'),
 ('manage_attendance','Attendance','/staff/attendance','attendance, students'),
 ('bulk_attendance','BulkAttendance','/staff/attendance/bulk','attendanceMap, daysArray, selectedMonth, selectedYear, students, years'),
 ('detailed_attendance','DetailedAttendance','/staff/attendance/detailed','allDates, report'),
 ('defaulters','AttendanceDefaulters','/staff/attendance/defaulters/:year/:month','defaulters, headerUrl, month, year'),

 ('timetable','Timetable','/staff/timetable','batches, error, groupedByStudent, groupedEntriesByStandard, selectedBatch, success'),
 ('syllabus_tracker','Syllabus','/staff/syllabus','batches, selectedBatchId, selectedBatchName, studentProgressMap, syllabusMap'),
 ('study_material','Materials','/staff/materials','batches, materials'),
 ('manage_batches','Batches','/staff/batches','batches'),
 ('solutions','Solutions','/staff/solutions','solutions, searchQuery'),
 ('generate_paper','GeneratePaper','/staff/generate-paper','batches, editTest'),
 ('../shared/view_solution','ViewSolution','/staff/solutions/:id','solution'),
 ('reports','Reports','/staff/reports','batchEnrollment, recentFees, recentTests, stats'),
 ('audit_trail','Audit','/staff/audit','currentAcademicYear, logs, queryQ, queryStatus, queryType, viewingYear'),
 ('finance','Finance','/staff/finance','academicMonths, currentAcademicYear, grossProfit, manualIncome, monthlyBreakdown, selectedMonth, studentFeeRevenue, teachers, totalExpense, totalIncome, transactions'),
 ('salaries','Salaries','/staff/salaries','academicMonths, currentAcademicYear, monthlyData, teachers, totals'),
 ('my_salary','MySalary','/staff/my-salary','currentAcademicYear, monthlyData, monthsPaid, teacher, totalPaid'),
 ('add_teacher','AddTeacher','/staff/teachers/new',''),
 ('edit_teacher','EditTeacher','/staff/teachers/:id','teacher'),
]
# hand fixes for markup that was unbalanced in the old template (browsers repaired it silently)
FIXES = {
 'Materials': [("  latestUploadDate = formatDate(sortedByDate[0].uploadDate, { day: 'numeric', month: 'short' });", "  if (sortedByDate.length && sortedByDate[0].uploadDate) latestUploadDate = formatDate(sortedByDate[0].uploadDate, { day: 'numeric', month: 'short' });")],
 'AttendanceDefaulters': [("  </div>\n\n  </div>\n      </main>", "  </div>\n\n      </main>")],
 'GeneratePaper': [("sanitizeHtml(editTest.htmlContent)", "editTest.htmlContent")],
}
only = set(sys.argv[1:])
for ejs, name, ep, names in PAGES:
    if only and name not in only: continue
    # endpoint with :params becomes a function of the route params
    ep_js = ep
    names = ', '.join(dict.fromkeys([n.strip() for n in (names + ', userRole, viewingYear, currentAcademicYear, availableYears').split(',') if n.strip()]))
    subprocess.run([sys.executable, '-I', '-X', 'utf8', 'tools/port.py', f'../views/teacher/{ejs}.ejs', name, ep.replace(':', '@'), names, 'staff'], check=True, capture_output=True)
    p = f'src/pages/staff/{name}.jsx'
    s = open(p, encoding='utf8').read()
    if ':' in ep or '@' in ep:
        fn = '(p) => `' + re.sub(r'@(\w+)', r'${p.\1}', ep.replace(':', '@')) + '`'
        s = s.replace('"' + ep.replace(':', '@') + '")', fn + ')')
    src = open(f'../views/teacher/{ejs}.ejs', encoding='utf8').read()
    body = src
    scripts = [m.group(1) for m in re.finditer(r'<script(?![^>]*\bsrc=)(?![^>]*application/json)[^>]*>(.*?)</script>', body, re.S)]
    sc = '\n'.join(scripts).strip('\n')
    libs = ''
    cms = [m.group(1) for m in re.finditer(r'<script[^>]*src="(https?://[^"]*(?:chart|tinymce|html2pdf)[^"]*)"', src)]
    if cms: libs = ', libs: [' + ', '.join('"' + c + '"' for c in cms) + ']'
    s = re.sub(r'signId\((\w+)\.(?:_id|id)\)', r'\1.sig', s)
    if sc:
        open(f'src/pages/staff/{name.lower()}.legacy.js', 'w', encoding='utf8').write(sc)
        s = s.replace(f'import "./{name}.css";', f'import "./{name}.css";\nimport legacyScript from "./{name.lower()}.legacy.js?raw";\nimport {{ useLegacyPage }} from "../../legacy";', 1)
        s = re.sub(r'(function ' + name + r'\(props\) \{\n(?:  const \{[^\n]*\} = props\.data;\n)?)', lambda m: m.group(1) + '  useLegacyPage({ script: legacyScript, data: props.data, reload: props.reload' + libs + ' });\n', s, count=1)
        if 'useLegacyPage({' not in s: print('!! no hook inserted', name)
    if not sc and '<form' in s and 'useLegacyPage({' not in s:
        # Pages with forms but no script still need the shared form handling (POST to the API, GET with query string).
        s = s.replace(f'import "./{name}.css";', f'import "./{name}.css";\nimport {{ useLegacyPage }} from "../../legacy";', 1)
        s = re.sub(r'(function ' + name + r'\(props\) \{\n(?:  const \{[^\n]*\} = props\.data;\n)?)', lambda m: m.group(1) + '  useLegacyPage({ script: "", data: props.data, reload: props.reload });\n', s, count=1)
    for old, new in FIXES.get(name, []):
        if old not in s: print('!! fix not applied', name, old[:40])
        s = s.replace(old, new, 1)
    open(p, 'w', encoding='utf8').write(s)
    print(name, 'script chars', len(sc), 'TODO:', len(re.findall(r'TODO', s)) - 1)

import subprocess as _sp
_sp.run([sys.executable, "-I", "-X", "utf8", "tools/fiximportant.py"], check=False)
_sp.run([sys.executable, "-I", "-X", "utf8", "tools/fixhtmlstrings.py"] + __import__("glob").glob("src/pages/staff/*.jsx"), check=False)
