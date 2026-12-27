"""Moves "!important" inline-style declarations out of style={{...}} into ref={imp({...})}. Run on generated pages."""
import re, sys, glob
def split_top(s):
    out=[]; d=0; q=None; cur=''
    for ch in s:
        if q:
            cur+=ch
            if ch==q: q=None
            continue
        if ch in '"\'`': q=ch; cur+=ch; continue
        if ch in '([{': d+=1
        if ch in ')]}': d-=1
        if ch==',' and d==0: out.append(cur.strip()); cur=''; continue
        cur+=ch
    if cur.strip(): out.append(cur.strip())
    return out
pat=re.compile(r'style=\{\{((?:[^{}]|\{[^{}]*\})*?!important(?:[^{}]|\{[^{}]*\})*)\}\}')
def fix(m):
    parts=split_top(m.group(1)); imps=[p for p in parts if '!important' in p]; rest=[p for p in parts if '!important' not in p]
    r=' ref={imp({'+', '.join(imps)+'})}'
    return ('style={{'+', '.join(rest)+'}}' if rest else '')+r
for f in glob.glob('src/pages/**/*.jsx', recursive=True):
    s=open(f,encoding='utf8').read(); n=pat.sub(fix,s); n=re.sub(r'\b(colSpan|rowSpan)="\{([^"]*)\}"', r'\1={\2}', n)
    if n!=s:
        if 'imp }' not in n and ' imp,' not in n:
            n=re.sub(r'import \{ formatDate,([^}]*)\} from "(\.\./\.\./ejsHelpers)";', lambda m:'import { imp, formatDate,'+m.group(1)+'} from "'+m.group(2)+'";', n, count=1)
        open(f,'w',encoding='utf8').write(n); print('fixed',f)

# ---- form fields: `value={..}` without onChange is a read-only controlled input in React; the EJS fields were editable.
def fix_values(src):
    out=[]; i=0
    while True:
        m=re.compile(r'<(input|textarea)\b').search(src,i)
        if not m: out.append(src[i:]); break
        out.append(src[i:m.start()]); j=m.end(); d=0; q=None
        while j<len(src):
            ch=src[j]
            if q:
                if ch==q and src[j-1]!='\\': q=None
            elif ch in '"\'`' and d==0 and ch!='`': q=ch
            elif ch=='{': d+=1
            elif ch=='}': d-=1
            elif ch=='>' and d==0 and src[j-1]!='=': break
            j+=1
        tag=src[m.start():j+1]
        if ' value={' in tag and 'onChange' not in tag and not re.search(r'type="(checkbox|radio)"',tag):
            tag=tag.replace(' value={',' defaultValue={',1)
        tag=re.sub(r'\sreadonly(?=[\s/>])',' readOnly',tag)
        out.append(tag); i=j+1
    return ''.join(out)
for f in glob.glob('src/pages/**/*.jsx', recursive=True):
    s=open(f,encoding='utf8').read(); n=fix_values(s)
    if n!=s: open(f,'w',encoding='utf8').write(n); print('values fixed',f)
