// 공부 자료 만들기: text/*.md → lessons.js, 그림 묶음과 내려받을 파일도 함께.   node learn/build.mjs
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const HERE = path.dirname(new URL(import.meta.url).pathname), at = p => path.join(HERE, p), read = p => fs.readFileSync(at(p), 'utf8');
const PARTS = ['자바스크립트 첫걸음', '그림과 움직임', '작은 섬 만들기', '진짜 게임 속으로', '유니티로 3D 섬'];
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function inline(s) {
  const keep = [], hold = h => `\u0001${keep.push(h) - 1}\u0001`;
  s = s.replace(/\\\|/g, '\u0002').replace(/`` (.+?) ``/g, (_, c) => hold(`<code>${esc(c)}</code>`)).replace(/`([^`]+)`/g, (_, c) => hold(`<code>${esc(c.replace(/\u0002/g, '|'))}</code>`)); s = esc(s);
  s = s.replace(/!\[(.*?)\]\((.+?)\)/g, '<figure><img src="$2" alt="$1" loading="lazy"><figcaption>$1</figcaption></figure>').replace(/\[(.+?)\]\((.+?)\)/g, (_, t, u) => `<a href="${u}"${/^http/.test(u) ? ' target="_blank" rel="noopener"' : /\.zip$/.test(u) ? ' download' : ''}>${t}</a>`).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  return s.replace(/\u0001(\d+)\u0001/g, (_, k) => keep[k]).replace(/\u0002/g, '|');
}
function tasks(t) { return t.trim().split('\n').filter(Boolean).map(l => { const q = l.split(' :: '); if (q.length !== 3) throw new Error('할 일의 칸이 셋이 아님: ' + l); return { say: inline(q[0]), check: q[1], hint: inline(q[2]) }; }); }
function lesson(title, body, where) {
  const L = body.split('\n'), out = [], labs = []; let goal = '', html = [], k = 0; const flush = () => { if (html.length) out.push(html.join('\n')); html = []; };
  const block = rows => {                       // 글 덩어리를 태그로
    const H = []; let n = 0; while (n < rows.length) { const l = rows[n];
      if (!l.trim()) { n++; continue; } if (l.startsWith('### ')) { H.push(`<h3>${inline(l.slice(4))}</h3>`); n++; continue; }
      if (l.startsWith('- [ ] ')) { const A = []; while (n < rows.length && rows[n].startsWith('- [ ] ')) A.push(rows[n++].slice(6)); H.push(`<ul class="ticks">${A.map(t => `<li><label><input type="checkbox"><span>${inline(t)}</span></label></li>`).join('')}</ul>`); continue; }
      if (/^(- |\d+\. )/.test(l)) { const num = /^\d/.test(l), from = num ? +l.match(/^\d+/)[0] : 1, A = []; while (n < rows.length && /^(- |\d+\. |   ?- )/.test(rows[n])) { if (/^   ?- /.test(rows[n])) A[A.length - 1] += `<ul><li>${inline(rows[n].trim().slice(2))}</li></ul>`; else A.push(inline(rows[n].replace(/^(- |\d+\. )/, ''))); n++; } H.push(`<${num ? `ol${from > 1 ? ` start="${from}"` : ''}` : 'ul'}>${A.map(t => `<li>${t}</li>`).join('')}</${num ? 'ol' : 'ul'}>`); continue; }
      if (l.startsWith('|')) { const A = []; while (n < rows.length && rows[n].startsWith('|')) A.push(rows[n++].replace(/\\\|/g, '\u0003').slice(1, -1).split('|').map(c => inline(c.trim().replace(/\u0003/g, '\\|')))); H.push(`<div class="wide"><table><thead><tr>${A[0].map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${A.slice(2).map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue; }
      const P = []; while (n < rows.length && rows[n].trim() && !/^(### |- |\d+\. |\|)/.test(rows[n])) P.push(rows[n++]); const t = inline(P.join(' ')); H.push(t.startsWith('<figure>') ? t : `<p>${t}</p>`); } return H.join('\n'); };
  while (k < L.length) { const l = L[k];
    if (l.startsWith('> ') && !goal) { goal = inline(l.slice(2)); k++; continue; }
    if (l.startsWith('```')) { const [kind, ...arg] = l.slice(3).split(' '), C = []; k++; while (L[k] !== '```') { if (L[k] === undefined) throw new Error('안 닫힌 칸: ' + title); C.push(L[k++]); } k++; const code = C.join('\n');
      if (kind === 'lab') { const S = code.split(/\n=== (답|할 일|시험)\n/), get = n => { const q = S.indexOf(n); return q < 0 ? '' : S[q + 1]; }; html.push(`<div class="lab" data-lab="${labs.length}"></div>`); labs.push({ flags: arg, code: S[0], answer: get('답'), tasks: tasks(get('할 일')), test: get('시험') }); }
      else if (kind === 'file') html.push(`<div class="file"><div class="bar"><b>${path.basename(arg[0])}</b><a href="${arg[0]}" download>받기</a><button class="copy">복사</button></div><pre><code data-lang="cs">${esc(read(arg[0]).trimEnd())}</code></pre></div>`);
      else if (kind === 'quiz') { const q = C[0], o = C.filter(x => /^[-*] /.test(x)), why = C.find(x => x.startsWith('= ')).slice(2); html.push(`<div class="quiz"><p>${inline(q)}</p>${o.map(x => `<button data-ok="${x[0] === '*' ? 1 : 0}">${inline(x.slice(2))}</button>`).join('')}<p class="why" hidden>${inline(why)}</p></div>`); }
      else html.push(`<div class="file"><div class="bar"><button class="copy">복사</button></div><pre><code data-lang="${kind}">${esc(code)}</code></pre></div>`); continue; }
    if (l.startsWith(':::')) { const [, kind, head] = l.match(/^:::(\w+) ?(.*)$/), C = []; k++; while (L[k] !== ':::') { if (L[k] === undefined) throw new Error('안 닫힌 상자: ' + title); C.push(L[k++]); } k++; html.push(`<aside class="${kind}"><b>${inline(head)}</b>${block(C)}</aside>`); continue; }
    const C = []; while (k < L.length && !/^(```|:::)/.test(L[k])) C.push(L[k++]); html.push(block(C)); }
  flush(); return { title, goal, html: out.join('\n'), labs };
}
const all = []; for (let p = 1; p <= 5; p++) { let code = false; const A = [[]]; for (const l of read(`text/${p}.md`).split('\n')) { if (l.startsWith('```')) code = !code; if (!code && l.startsWith('# ')) A.push([l.slice(2)]); else A[A.length - 1].push(l); } for (const [t, ...b] of A.slice(1)) all.push({ part: p, ...lesson(t, b.join('\n')) }); }
fs.writeFileSync(at('lessons.js'), `// build.mjs가 text/*.md로 만든 파일이에요. 직접 고치지 마세요\nwindow.COURSE = ${JSON.stringify({ parts: PARTS, lessons: all })};\n`);
// 수업에서 쓰는 그림만 골라 담아요
const ctx = {}; new Function('window', fs.readFileSync(at('../new/src/assets.js'), 'utf8'))(ctx); const want = ['tree', 'pine', 'rock', 'bush', 'hut', 'pfront', 'vfront', 'fire', 'stump', 'hen', 'boat']; fs.writeFileSync(at('files/small-island/art.js'), '// 바닷가 섬의 그림. w와 h는 한 칸의 크기, n은 칸 수, ax와 ay는 발이 닿는 자리예요\nwindow.ART = {\n' + want.map(k => `  ${k}: ${JSON.stringify(ctx.ART[k])}`).join(',\n') + '\n};\n');
for (const [zip, dir, files] of [['small-island.zip', 'files', ['small-island']], ['unity-scripts.zip', '.', ['unity']]]) { fs.rmSync(at('files/' + zip), { force: true }); execFileSync('zip', ['-rqX', at('files/' + zip), ...files, '-x', '*.DS_Store'], { cwd: at(dir) }); }
console.log(`수업 ${all.length}개, 실습 ${all.reduce((n, l) => n + l.labs.length, 0)}개, 할 일 ${all.reduce((n, l) => n + l.labs.reduce((m, b) => m + b.tasks.length, 0), 0)}개`); all.forEach((l, k) => console.log(k + 1, l.title));
