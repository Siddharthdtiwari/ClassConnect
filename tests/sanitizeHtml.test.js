const test = require('node:test');
const assert = require('node:assert');
const { sanitizeTest, sanitizeSolution } = require('../utils/sanitizeHtml');

test('keeps normal paper markup', () => {
  const out = sanitizeTest('<h2 class="t">Q1</h2><p style="text-align:center"><strong>Solve</strong> x<sup>2</sup></p><table><tr><td>1</td></tr></table>');
  assert.match(out, /<h2 class="t">Q1<\/h2>/);
  assert.match(out, /<p style="text-align:center">/);
  assert.match(out, /<sup>2<\/sup>/);
  assert.match(out, /<table><tr><td>1<\/td><\/tr><\/table>/);
});
test('drops scripts with their content and event handlers', () => {
  const out = sanitizeTest('<p onclick="x()">hi</p><script>alert(1)</script><img src="https://a.b/c.png" onerror="alert(1)">');
  assert.ok(!/script|alert|onclick|onerror/i.test(out), out);
  assert.match(out, /<p>hi<\/p>/);
});
test('removes unknown tags but keeps their text', () => {
  const out = sanitizeTest('<marquee>moving</marquee><a href="javascript:alert(1)">link</a><iframe src="https://x.y"></iframe>');
  assert.ok(!/<marquee|<a |iframe|javascript/i.test(out), out);
  assert.match(out, /moving/);
  assert.match(out, /link/);
});
test('images: https only', () => {
  assert.match(sanitizeTest('<img src="https://x.y/a.png" alt="logo">'), /src="https:\/\/x\.y\/a\.png"/);
  for (const bad of ['http://x.y/a.png', 'javascript:alert(1)', 'data:image/svg+xml;base64,AAAA', '//x.y/a.png']) {
    assert.ok(!/src=/i.test(sanitizeTest(`<img src="${bad}">`)), bad);
  }
});
test('styles that load or run things are dropped', () => {
  for (const bad of ['background:url(https://x.y/p.png)', 'width:expression(alert(1))', 'background:url(javascript:alert(1))', '-moz-binding:url(x)']) {
    assert.ok(!/style=/i.test(sanitizeTest(`<p style="${bad}">x</p>`)), bad);
  }
  assert.match(sanitizeTest('<p style="color:red;margin:0">x</p>'), /style="color:red;margin:0"/);
});
test('solutions allow only colour, alignment and weight', () => {
  const out = sanitizeSolution('<p style="color:red;position:fixed;text-align:center;font-weight:bold">x</p><img src="https://x.y/a.png">');
  assert.match(out, /color:\s*red/);
  assert.match(out, /text-align:\s*center/);
  assert.ok(!/position/.test(out), out);
  assert.ok(!/<img/.test(out), out);
});
test('empty and non-string input', () => {
  assert.strictEqual(sanitizeTest(null), '');
  assert.strictEqual(sanitizeTest(undefined), '');
  assert.strictEqual(sanitizeSolution(''), '');
});
