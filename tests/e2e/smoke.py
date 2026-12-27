import sys, json
from playwright.sync_api import sync_playwright
import os
U=os.environ.get('E2E_URL','http://localhost:3100')
failures=[]
staff=['/staff','/staff/students','/staff/students/bulk-add','/staff/fees','/staff/fees/bulk','/staff/fees/revenue','/staff/fees/defaulters','/staff/tests','/staff/tests/bulk','/staff/scores','/staff/scores/bulk','/staff/attendance','/staff/attendance/bulk','/staff/attendance/detailed','/staff/attendance/defaulters/2026/12','/staff/leaderboard','/staff/timetable','/staff/syllabus','/staff/materials','/staff/batches','/staff/reports','/staff/audit','/staff/finance','/staff/salaries','/staff/my-salary','/staff/teachers','/staff/generate-paper','/staff/solutions']
student=['/student','/student/fees','/student/attendance','/student/scores','/student/leaderboard','/student/timetable','/student/content','/student/syllabus','/student/profile','/student/solutions','/student/take-test']
with sync_playwright() as p:
    b=p.chromium.launch()
    for role,paths,login,uid in (('staff',staff,'/login/staff','ADM1'),('student',student,'/login','TH100')):
        pg=b.new_page(viewport={'width':1440,'height':900}); errs=[]; bad=[]
        pg.on('pageerror',lambda e:errs.append(str(e)[:140])); pg.on('response',lambda r: bad.append(f'{r.status} {r.url.replace(U,"")[:70]}') if r.status>=400 and '/api/' in r.url else None)
        pg.goto(U+login,wait_until='domcontentloaded'); pg.wait_for_timeout(700)
        pg.fill('input[type="text"]',uid); pg.fill('input[type="password"]','password123'); pg.click('button[type="submit"]'); pg.wait_for_timeout(2500)
        for path in paths:
            errs.clear(); bad.clear(); pg.goto(U+path,wait_until='domcontentloaded'); pg.wait_for_timeout(1800)
            txt=pg.inner_text('body')[:200].replace('\n',' ')
            flag = ('ERR '+'; '.join(errs[:2])) if errs else ''
            if bad: flag+=' API '+', '.join(bad[:2])
            if 'Request failed' in txt or 'Something went wrong' in txt: flag+=' UI-ERROR:'+txt[:80]
            print(f'{role} {path:42s}', flag or 'ok')
            if flag and 'solutions' not in path: failures.append(role+' '+path)  # solutions need an external service
    b.close()
sys.exit(1 if failures else 0)
