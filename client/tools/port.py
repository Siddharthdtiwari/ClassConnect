"""usage: py tools/port.py <ejs path> <Name> <endpoint> "<data vars comma separated>" [dir=staff]
Runs ejs2jsx, then fills in the data plumbing so only page logic (scripts) is left to port by hand."""
import subprocess, sys, os, re
ejs, name, endpoint, names = sys.argv[1:5]
d = sys.argv[5] if len(sys.argv) > 5 else 'staff'
out = f'src/pages/{d}'
scope = 'pg-' + re.sub(r'(?<!^)(?=[A-Z])', '-', name).lower()
subprocess.run([sys.executable, '-I', '-X', 'utf8', 'tools/ejs2jsx.py', ejs, out, name, scope], check=True)
p = f'{out}/{name}.jsx.draft'
s = open(p, encoding='utf8').read()
s = s.replace('import { Fragment } from "react";', 'import { Fragment, useState, useEffect, useMemo, useRef } from "react";')
wrap = 'studentPage' if d == 'student' else 'staffPage'
s = s.replace('import "./' + name + '.css";', 'import { ' + wrap + ' } from "../../components/ejsPage";\nimport { api } from "../../api";\nimport { useDialogs } from "../../components/dialogs";\nimport { formatDate, formatTime, formatDateTime, safeHref, cssObj, safeJson } from "../../ejsHelpers";\nimport "./' + name + '.css";')
s = s.replace('export default function ' + name + '(props) {\n  const { /* TODO: destructure the data this page needs */ } = props.data || {};',
              'function ' + name + '(props) {\n  const { ' + names + ' } = props.data;')
s = s.rstrip() + '\n\nexport default ' + wrap + '(' + name + ', "' + endpoint + '");\n'
open(f'{out}/{name}.jsx', 'w', encoding='utf8').write(s)
# STUDENT POST
if d == 'student':
    s = open(f'{out}/{name}.jsx', encoding='utf8').read()
    s = s.replace('import { Fragment', 'import { useNavigate } from "react-router-dom";\nimport { useAuth } from "../../auth";\nimport { Fragment', 1) if 'useNavigate' not in s else s
    s = s.replace('import { useDialogs }', 'import { copyToClipboard } from "../../ejsHelpers";\nimport { useDialogs }', 1)
    s = re.sub(r"signId\(student\._id\)", "props.data.sig", s)
    s = re.sub(r"window\.location\.href='/student/logout'", "doLogout()", s)
    def go(m):
        path = m.group(1); r = {'dashboard':'/student','fee_payment':'/student/fees','attendance':'/student/attendance','test_score':'/student/scores','leader_board':'/student/leaderboard','timetable':'/student/timetable','content':'/student/content','syllabus':'/student/syllabus','edit_profile':'/student/profile','solutions':'/student/solutions'}.get(path)
        return "nav('" + r + "')" if r else m.group(0)
    s = re.sub(r"window\.location\.href='/student/(\w+)'", go, s)
    s = s.replace('  return (\n    <div className={`', '  const nav = useNavigate();\n  const { logout } = useAuth();\n  const doLogout = () => { logout(); nav("/login"); };\n  return (\n    <div className={`', 1)
    open(f'{out}/{name}.jsx', 'w', encoding='utf8').write(s)
os.remove(p)
print('written', f'{out}/{name}.jsx', 'TODOs:', s.count('TODO'))
