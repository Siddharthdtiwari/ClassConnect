"""Inside dangerouslySetInnerHTML string literals the converter left JSX spellings (strokeWidth, style={{..}}),
which the HTML parser ignores. Put them back to HTML spellings. Usage: py tools/fixhtmlstrings.py <files...>"""
import re, sys
def kebab(s): return re.sub(r'([A-Z])', lambda m: '-' + m.group(1).lower(), s)
def style_obj(m):
    parts = re.findall(r'(\w+)\s*:\s*"([^"]*)"', m.group(1))
    return 'style="' + ';'.join(f'{kebab(k)}:{v}' for k, v in parts) + '"'
def fix_line(l):
    l = re.sub(r'style=\{\{([^}]*)\}\}', style_obj, l)
    l = re.sub(r'\b(stroke|fill|clip)(Width|Linecap|Linejoin|Rule|Opacity|Dasharray)=', lambda m: m.group(1) + '-' + m.group(2).lower() + '=', l)
    l = re.sub(r'\bclipRule=', 'clip-rule=', l); l = re.sub(r'\bfillRule=', 'fill-rule=', l)
    return l
for f in sys.argv[1:]:
    src = open(f, encoding='utf8').read().split('\n'); out = []; n = 0
    for l in src:
        if '__html' in l:
            # only touch text inside quotes/backticks after __html:
            i = l.index('__html'); new = l[:i] + fix_line(l[i:])
            n += new != l; l = new
        out.append(l)
    if n: open(f, 'w', encoding='utf8').write('\n'.join(out)); print(f, n)

# Second pass: inside onClick handlers, a quoted URL such as '/public/report/{student._id}/{props.data.sig}' came out of the
# EJS conversion with braces but no template literal, so the braces were sent as text. Turn those into template literals.
for f in sys.argv[1:]:
    s = open(f, encoding='utf8').read()
    def lit(m):
        body = m.group(1)
        if not re.search(r'(?<!\$)\{[A-Za-z_][\w.]*\}', body): return m.group(0)
        return '`' + re.sub(r'(?<!\$)\{([A-Za-z_][\w.]*)\}', r'${\1}', body) + '`'
    new = re.sub(r"(?<=onClick=\{\(event\) => \{)([^\n]*)", lambda m: re.sub(r"'(/(?:public|teacher|student)/[^'`]*)'", lit, m.group(1)), s)
    if new != s: open(f, 'w', encoding='utf8').write(new); print('template-literal fix', f)

# Third pass: the old templates printed nothing for a missing value; `${x}` prints the word "undefined". For attributes that
# hold a single value, print an empty string instead when the value is missing (0 and false still print).
for f in sys.argv[1:]:
    s = open(f, encoding='utf8').read()
    new = re.sub(r'=\{`\$\{([^`{}]+)\}`\}', lambda m: '={String((' + m.group(1) + ') ?? "")}', s)
    if new != s: open(f, 'w', encoding='utf8').write(new); print('missing-value fix', f)
