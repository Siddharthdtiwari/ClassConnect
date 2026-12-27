"""Converts an EJS page to a JSX skeleton + a scoped CSS file.
Mechanical parts only: class/for/style attributes, SVG attributes, EJS output tags, if/else and forEach blocks.
Anything it cannot translate is left as /* TODO: ... */ so it can be finished by hand.
usage: py ejs2jsx.py views/teacher/dashboard.ejs  out_dir  Name  scope-class"""
import re, sys, os, html

src, outdir, name, scope = sys.argv[1:5]
s = open(src, encoding='utf8').read()
# CSRF fields are not needed: the React app authenticates with a bearer token
s = re.sub(r'<input(?:[^>]|%>)*?name="_csrf"(?:[^>]|%>)*?(?<!%)>', '', s)
# <script id="x" type="application/json">...</script> carries page data for the page script: keep it as a hidden element
s = re.sub(r'<script\b([^>]*)type="application/json"([^>]*)>(.*?)</script>', lambda m: '<div' + m.group(1) + m.group(2) + ' style="display:none">' + m.group(3) + '</div>', s, flags=re.S)

# ---------- pull out <style> blocks (scoped later) and drop head/scripts/includes ----------
css = '\n'.join(re.findall(r'<style[^>]*>(.*?)</style>', s, re.S))
bm = re.search(r'<body([^>]*)>(.*)</body>', s, re.S)
body_attrs = bm.group(1) if bm else ''
body = bm.group(2) if bm else s
body = re.sub(r'<style[^>]*>.*?</style>', '', body, flags=re.S)
body = re.sub(r'<script[^>]*>.*?</script>', '', body, flags=re.S)
def inc(m):
    n = m.group(1)
    return '<TeacherSidebar />' if 'teacher_sidebar' in n else ''
body = re.sub(r"<%-\s*include\('([^']*)'[^%]*%>", inc, body)
body = re.sub(r'<!--.*?-->', '', body, flags=re.S)

# inline handlers (onclick="...") may print server values with <%= %>; turn them into real expressions first
handlers = []
def grab_handlers(text):
    res = ''; pos = 0
    for m in re.finditer(r'\bon(click|change|submit|input|keyup|keydown)="', text):
        if m.start() < pos: continue
        i = m.end()
        while i < len(text):
            if text.startswith('<%', i):
                i = text.index('%>', i) + 2; continue
            if text[i] == '"': break
            i += 1
        code = text[m.end():i].replace('&quot;', '"').strip().rstrip(';')
        code = re.sub(r"(['\"])<%=\s*(.*?)\s*%>\1", lambda x: '(' + x.group(2) + ')', code, flags=re.S)
        code = re.sub(r'<%=\s*(.*?)\s*%>', lambda x: '(' + x.group(1) + ')', code, flags=re.S)
        code = re.sub(r'\bthis\b', 'event.currentTarget', code)
        code = re.sub(r'\b(?:window\.)?location\.href\s*=\s*(.+)$', r'window.__go(\1)', code)
        code = re.sub(r"window\.open\(\s*([^,)]+?)(?:,\s*'_blank')?\)", r'window.__web(\1)', code)
        ev = {'click':'onClick','change':'onChange','submit':'onSubmit','input':'onInput','keyup':'onKeyUp','keydown':'onKeyDown'}[m.group(1)]
        if m.group(1) == 'submit' and code.startswith('return '):
            code = 'if (!(' + code[7:] + ')) event.preventDefault()'
        handlers.append(ev + '={(event) => { ' + code + ' }}')
        res += text[pos:m.start()] + '@@HND%d@@' % (len(handlers) - 1); pos = i + 1
    return res + text[pos:]
body = grab_handlers(body)
# an if/else chain that only chooses between opening tags (<td class="a"> / <td class="b">) becomes one tag with a computed class
def merge_open_tag_chains(text):
    A = r'(?:[^<>]|<%(?:(?!%>).)*%>)*'   # attributes may themselves contain <%= %> output
    pat = re.compile(r'<%\s*if\s*\(((?:(?!%>).)*?)\)\s*\{\s*%>\s*<(\w+)(' + A + r')>\s*((?:<%\s*\}\s*else\s+if\s*\((?:(?!%>).)*?\)\s*\{\s*%>\s*<\2' + A + r'>\s*)*)<%\s*\}\s*else\s*\{\s*%>\s*<\2(' + A + r')>\s*<%\s*\}\s*%>', re.S)
    def cls_expr(cl):
        m = re.fullmatch(r'<%=\s*(.*?)\s*%>', cl.strip(), re.S)
        return '(' + m.group(1) + ')' if m else "'" + cl.replace("'", "\\'") + "'"
    def sub(m):
        cond0, tag, attrs0, middle, attrs_else = m.group(1), m.group(2), m.group(3), m.group(4), m.group(5)
        conds = [cond0] + re.findall(r'else\s+if\s*\(((?:(?!%>).)*?)\)\s*\{', middle, re.S)
        attr_list = [attrs0] + re.findall(r'%>\s*<\w+(' + A + r')>', middle) + [attrs_else]
        classes = []
        for at in attr_list:
            mm = re.search(r'class="([^"]*)"', at); classes.append(mm.group(1) if mm else '')
        rest = [re.sub(r'class="[^"]*"', '', at).strip() for at in attr_list]
        if len(set(rest)) != 1: return m.group(0)
        expr = ''.join('(%s) ? %s : ' % (c.strip(), cls_expr(cl)) for c, cl in zip(conds, classes[:-1])) + cls_expr(classes[-1])
        return '<' + tag + ' class="<%= ' + expr + ' %>"' + (' ' + rest[0] if rest[0] else '') + '>'
    for _ in range(3):
        new = pat.sub(sub, text)
        if new == text: break
        text = new
    return text
body = merge_open_tag_chains(body)
# boolean attributes printed by the template: <option <%= cond ? 'selected' : '' %>>  ->  selected={!!(cond)}
attrs = []
def bool_attr(m):
    cond, name = m.group(1).strip(), m.group(2)
    jsx_name = {'selected': 'selected', 'checked': 'defaultChecked'}.get(name, name)
    attrs.append(jsx_name + '={!!(' + cond + ')}')
    return '@@ATTR%d@@' % (len(attrs) - 1)
body = re.sub(r'<%=\s*((?:(?!%>).)+?)\s*\?\s*[\'"](selected|checked|disabled|hidden|required|readonly|multiple)[\'"]\s*:\s*[\'"]{2}\s*%>', bool_attr, body, flags=re.S)
def bool_attr_inv(m):
    cond, name = m.group(1).strip(), m.group(2)
    jsx_name = {'selected': 'selected', 'checked': 'defaultChecked'}.get(name, name)
    attrs.append(jsx_name + '={!(' + cond + ')}')
    return '@@ATTR%d@@' % (len(attrs) - 1)
body = re.sub(r'<%=\s*((?:(?!%>).)+?)\s*\?\s*[\'"]{2}\s*:\s*[\'"](selected|checked|disabled|hidden|required|readonly|multiple)[\'"]\s*%>', bool_attr_inv, body, flags=re.S)
# ---------- tokenise EJS ----------
tokens = re.split(r'(<%[-=_#]?.*?%>)', body, flags=re.S)
out = []
prelude = []
maps = []
stack = []  # entries: 'if' / 'if-else' / 'map'
def jsx_text(t):
    return t.replace('{', '{"{"}').replace('}', '{"}"}')

def balanced(text, i, open_c, close_c):
    """index just after the bracket that closes the one at text[i]"""
    d = 0
    while i < len(text):
        ch = text[i]
        if ch in '\'"`':
            q = ch; i += 1
            while i < len(text) and text[i] != q:
                if text[i] == '\\': i += 1
                i += 1
        elif ch == open_c: d += 1
        elif ch == close_c:
            d -= 1
            if d == 0: return i + 1
        i += 1
    return len(text)

def in_map():
    inmap = [x for x in stack if isinstance(x, tuple)]
    return maps[inmap[-1][1]]['pre'] if inmap else prelude

def open_map(src, args, pre=None):
    if len(args) < 2: args = args + ['_i']
    n = len(maps); maps.append({'src': src, 'args': args, 'pre': []})
    out.append('@@MAP%d@@' % n); stack.append(('map', n))

def scriptlet(code):
    i = 0
    while i < len(code):
        rest = code[i:].lstrip(); i = len(code) - len(rest)
        if not rest: break
        # closers: "}", "});", "})" ...
        m = re.match(r'\}\s*(?:\)\s*)?;?', rest)
        if rest.startswith('}') and not re.match(r'\}\s*else', rest):
            top = stack.pop() if stack else None
            if isinstance(top, tuple): out.append('</Fragment>); })}')
            elif top == 'if-else': out.append('</>)}')
            elif top in ('if', 'if-elif'): out.append('</>) : null}')
            else: out.append('/* TODO: unmatched close */')
            i += m.end(); continue
        m = re.match(r'\}\s*else\s+if\s*\(', rest)
        if m:
            end = balanced(rest, m.end() - 1, '(', ')'); cond = rest[m.end():end - 1]
            out.append('</>) : (' + cond + ') ? (<>'); stack[-1] = 'if-elif'
            i += rest.index('{', end) + 1; continue
        m = re.match(r'\}\s*else\s*\{', rest)
        if m:
            out.append('</>) : (<>'); stack[-1] = 'if-else'; i += m.end(); continue
        m = re.match(r'if\s*\(', rest)
        if m:
            end = balanced(rest, m.end() - 1, '(', ')'); cond = rest[m.end():end - 1]
            tail = rest[end:].lstrip()
            if tail.startswith('{'):
                out.append('{(' + cond + ') ? (<>'); stack.append('if')
                i += rest.index('{', end) + 1; continue
        m = re.match(r'for\s*\(\s*(?:let|var|const)\s+(\w+)\s*=', rest)
        if m:
            end = balanced(rest, rest.index('(') , '(', ')'); head = rest[rest.index('(') + 1:end - 1]
            v = m.group(1)
            open_map('(() => { const __r = []; for (' + head + ') __r.push(' + v + '); return __r; })()', [v])
            i += rest.index('{', end) + 1; continue
        # statements, possibly containing "<expr>.forEach(<arrow> {" as the block opener
        m = re.search(r'\.forEach\(\s*(?:function\s*)?(\(\s*\[[\w, ]*\]\s*\)|\([\w, ]*\)|\w+)\s*(?:=>)?\s*\{', rest)
        fe_start = None
        if m:
            # walk back over the expression the method is called on: a.b.c, a[0].b, ['x','y'], f(x).y ...
            k = m.start()
            while k > 0:
                ch = rest[k - 1]
                if ch in ')]':
                    o = '(' if ch == ')' else '['
                    d = 0; q = k - 1
                    while q >= 0:
                        if rest[q] == ch: d += 1
                        elif rest[q] == o:
                            d -= 1
                            if d == 0: break
                        q -= 1
                    k = q
                elif re.match(r'[\w.$]', ch): k -= 1
                else: break
            fe_start = k
        first_stmt_end = None
        depth = 0; j = 0
        while j < len(rest):
            ch = rest[j]
            if ch in '\'"`':
                q = ch; j += 1
                while j < len(rest) and rest[j] != q:
                    if rest[j] == '\\': j += 1
                    j += 1
            elif ch in '({[': depth += 1
            elif ch in ')}]': depth -= 1
            elif ch == ';' and depth == 0:
                first_stmt_end = j + 1; break
            if m and j == m.start() and depth == 0 and False: pass
            j += 1
        # a forEach opener that is not closed inside this chunk starts a block
        if m and (first_stmt_end is None or fe_start < first_stmt_end) and rest[m.end():].count('{') + 1 > rest[m.end():].count('}'):
            before = rest[:fe_start].strip()
            if before: in_map().append(before if before.endswith(';') else before + ';')
            argtxt = m.group(1)
            args = [argtxt.strip()[1:-1].strip()] if (argtxt.startswith('(') and '[' in argtxt) else [a.strip() for a in argtxt.strip('()').split(',') if a.strip()]
            open_map(rest[fe_start:m.start()], args)
            i += m.end(); continue
        stmt = rest[:first_stmt_end] if first_stmt_end else rest
        # statement ending in a block we cannot translate
        if first_stmt_end is None and stmt.count('{') != stmt.count('}'):
            out.append('{/* TODO: ' + re.sub(r'\s+', ' ', stmt).replace('*/', '') + ' */}'); break
        stmt = re.sub(r'\s+', ' ', stmt).strip()
        if stmt:
            if re.match(r'^renderLeaderboardSection', stmt): out.append('{/* TODO: ' + stmt + ' */}')
            else: in_map().append(stmt if stmt.endswith(';') else stmt + ';')
        i += first_stmt_end if first_stmt_end else len(rest)

for t in tokens:
    if not t.startswith('<%'):
        out.append(jsx_text(t)); continue
    kind = t[2] if t[2] in '-=_#' else ''
    code = t[2 + (1 if kind else 0):-2].strip()
    if kind == '=':
        out.append('{' + code + '}')
    elif kind == '-':
        out.append('<span dangerouslySetInnerHTML={{__html: ' + code + '}} />')
    elif kind == '#':
        continue
    else:
        code = re.sub(r'(?m)^\s*//.*$', '', code)
        scriptlet(code)
b = ''.join(out)
for n, a_ in enumerate(attrs): b = b.replace('@@ATTR%d@@' % n, a_)
for n, mp in enumerate(maps):
    b = b.replace('@@MAP%d@@' % n, '{' + mp['src'] + '.map((' + ', '.join(mp['args']) + ') => { ' + ' '.join(mp['pre']) + ' return (<Fragment key={' + mp['args'][1] + '}>')

# ---------- internal links: website paths -> React routes ----------
ROUTES = {'dashboard':'/staff','manage_students':'/staff/students','manage_fees':'/staff/fees','manage_tests':'/staff/tests','manage_score':'/staff/scores','leaderboard':'/staff/leaderboard','manage_attendance':'/staff/attendance','study_material':'/staff/materials','timetable':'/staff/timetable','syllabus':'/staff/syllabus','manage_batches':'/staff/batches','solutions':'/staff/solutions','reports':'/staff/reports','finance':'/staff/finance','salaries':'/staff/salaries','my-salary':'/staff/my-salary','add_teacher':'/staff/teachers','reports/audit':'/staff/audit','bulk_fees':'/staff/fees/bulk','bulk_tests':'/staff/tests/bulk','bulk_marks':'/staff/scores/bulk','bulk_attendance':'/staff/attendance/bulk','bulk_add_students':'/staff/students/bulk-add','revenue_report':'/staff/fees/revenue','fee_defaulters':'/staff/fees/defaulters','detailed_attendance':'/staff/attendance/detailed','generate_paper':'/staff/generate-paper'}
def link(m):
    p = m.group(1); q = m.group(2) or ''
    path = p[len('/teacher/'):]
    dyn = ''
    if '{' in path:
        i = path.index('{'); dyn = path[i:]; path = path[:i]
    vp = re.match(r'view_profile/(.*)', path + dyn)
    if vp: return 'to={`/staff/students/' + vp.group(1) + '`}'
    ep = re.match(r'edit_profile/(.*)', path + dyn)
    if ep: return 'to={`/staff/students/' + ep.group(1) + '/edit`}'
    et = re.match(r'edit_teacher/(.*)', path + dyn)
    if et: return 'to={`/staff/teachers/' + et.group(1) + '`}'
    if path in ROUTES: return 'to={`' + ROUTES[path] + dyn.replace('{', '${') + q + '`}' if dyn else 'to="' + ROUTES[path] + q + '"'
    return None
SROUTES = {'dashboard':'/student','fee_payment':'/student/fees','attendance':'/student/attendance','test_score':'/student/scores','leader_board':'/student/leaderboard','timetable':'/student/timetable','content':'/student/content','syllabus':'/student/syllabus','edit_profile':'/student/profile','profile':'/student/profile','view_profile':'/student','solutions':'/student/solutions','take_test':'/student/take-test'}
def slink(m):
    path = m.group(1)[len('/student/'):]; q = m.group(2) or ''
    if path in SROUTES: return '<Link to="' + SROUTES[path] + q + '"'
    return m.group(0)
b = re.sub(r'<a href="(/student/[^"?]*)(\?[^"]*)?"', slink, b)
def tlink(m):
    r = link(m)
    return m.group(0) if r is None else '<Link ' + r
b = re.sub(r'<a href="(/teacher/[^"?]*)(\?[^"]*)?"', tlink, b)
b = re.sub(r'<a href=\{`(/teacher/[^`]*)`\}', lambda m: '<Link to={`' + m.group(1).replace('/teacher/view_profile/', '/staff/students/').replace('/teacher/', '/staff/') + '`}', b)
b = re.sub(r'to=\{`([^`]*)`\}', lambda m: 'to={`' + re.sub(r'(?<!\$)\{', '${', m.group(1)) + '`}', b)
# closing tags of converted links: only those that were opened as Link (balanced by order)
parts = re.split(r'(<Link\b|<a\b|</a>)', b); depth = []; res_ = []
for t in parts:
    if t == '<Link': depth.append('Link'); res_.append(t)
    elif t == '<a': depth.append('a'); res_.append(t)
    elif t == '</a>': res_.append('</Link>' if depth and depth.pop() == 'Link' else t)
    else: res_.append(t)
b = ''.join(res_)

# ---------- HTML -> JSX ----------
b = re.sub(r'(?<![\w-])class=', 'className=', b)
b = re.sub(r'\bfor=', 'htmlFor=', b)
for a, r in [('stroke-width', 'strokeWidth'), ('stroke-linecap', 'strokeLinecap'), ('stroke-linejoin', 'strokeLinejoin'), ('fill-rule', 'fillRule'), ('clip-rule', 'clipRule'),
             ('stroke-dasharray', 'strokeDasharray'), ('stop-color', 'stopColor'), ('stroke-opacity', 'strokeOpacity'), ('fill-opacity', 'fillOpacity'),
             ('viewbox', 'viewBox'), ('tabindex', 'tabIndex'), ('readonly', 'readOnly'), ('maxlength', 'maxLength'), ('autocomplete', 'autoComplete'), ('colspan', 'colSpan'), ('rowspan', 'rowSpan'), ('enctype', 'encType'), ('inputmode', 'inputMode')]:
    b = re.sub(r'\b' + a + r'=', r + '=', b)
def style_obj(m):
    decl = m.group(1)
    if '<%' in decl or '{' in decl:
        return 'style={cssObj(`' + re.sub(r'(?<!\$)\{', '${', decl.replace('`', '\\`')) + '`)}'
    items = []
    for d in decl.split(';'):
        if ':' not in d: continue
        k, v = d.split(':', 1)
        k = k.strip(); v = v.strip().replace('"', '\\"')
        if k.startswith('--'): key = '"' + k + '"'
        else: key = re.sub(r'-(\w)', lambda x: x.group(1).upper(), k)
        items.append(f'{key}: "{v}"')
    return 'style={{' + ', '.join(items) + '}}'
b = re.sub(r'style="([^"]*)"', style_obj, b)
def attr_tpl(m):
    name, val = m.group(1), m.group(2)
    # literal text is escaped; {expression} parts are kept as code (they may contain their own template literals)
    res = ''; i = 0
    while i < len(val):
        ch = val[i]
        if ch == '{':
            d = 0; j = i
            while j < len(val):
                if val[j] == '{': d += 1
                elif val[j] == '}':
                    d -= 1
                    if d == 0: break
                j += 1
            res += '${' + val[i + 1:j] + '}'; i = j + 1
        else:
            res += ('\\`' if ch == '`' else ch); i += 1
    return name + '={`' + res + '`}'
b = re.sub(r'(\b(?:className|href|src|title|value|id|name|placeholder|data-[\w-]+|aria-[\w-]+|action)) ?= ?"([^"]*\{[^"]*)"', attr_tpl, b)
b = re.sub(r"(data-[\w-]+)='\{(JSON\.stringify\([^']*\))\}'", lambda m: m.group(1) + '={' + m.group(2) + '}', b)
# void tags self-close
b = re.sub(r'<(input|img|br|hr|meta|link)\b([^>]*?)(?<!/)>', r'<\1\2 />', b)
# inline handlers can't live in JSX as strings
def handler(m):
    ev = {'click':'onClick','change':'onChange','submit':'onSubmit','input':'onInput','keyup':'onKeyUp','keydown':'onKeyDown'}[m.group(1)]
    code = m.group(2).replace('&quot;','"').strip().rstrip(';')
    code = re.sub(r'\bthis\b', 'event.currentTarget', code)
    if '{' in code and '=>' not in code and 'function' not in code:
        code = code  # interpolations from EJS are kept; fix by hand if needed
    return ' ' + ev + '={(event) => { ' + code + ' }}'
b = re.sub(r'\s+on(click|change|submit|input|keyup|keydown)="([^"]*)"', handler, b)
b = re.sub(r'\b(checked|disabled|selected|required|hidden|multiple|autofocus)(?=[\s/>])(?!=)', lambda m: m.group(1) if False else m.group(1), b)
b = b.replace('selected', 'selected') 

for n, h_ in enumerate(handlers): b = b.replace('@@HND%d@@' % n, h_)
bc = re.search(r'class="([^"]*)"', body_attrs); body_cls = bc.group(1) if bc else ''
bs = re.search(r'style="([^"]*)"', body_attrs)
body_style = style_obj(re.match(r'style="([^"]*)"', 'style="' + bs.group(1) + '"')) [len('style='):] if bs else '{{}}'
body_style = body_style[1:-1]  # strip one brace layer: JSX writes style={...}
pre = '\n  '.join(prelude)
jsx = f'''import {{ Fragment }} from "react";
import {{ Link }} from "react-router-dom";
import TeacherSidebar from "../../components/TeacherSidebar";
import "./{name}.css";

/* Generated by tools/ejs2jsx.py from {src.replace(os.sep, '/')}. Finish the TODOs by hand. */
export default function {name}(props) {{
  const {{ /* TODO: destructure the data this page needs */ }} = props.data || {{}};
  {pre}
  return (
    <div className={{`{scope} {body_cls}`}} style={{{body_style}}}>
{b}
    </div>
  );
}}
'''
os.makedirs(outdir, exist_ok=True)
open(os.path.join(outdir, name + '.jsx.draft'), 'w', encoding='utf8').write(jsx)

# ---------- scope CSS (postcss-nested resolves it) ----------
css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
open(os.path.join(outdir, name + '.css'), 'w', encoding='utf8').write('.' + scope + ' {\n' + css + '\n}\n')
print('ok', name, 'jsx', len(jsx), 'css', len(css), 'todos', jsx.count('TODO'))
