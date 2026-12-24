import { runMessages, type RunReport } from '@proofkit/contracts'

const states = { passed: 'PASS', failed: 'FAIL', skipped: 'SKIP', cancelled: 'CANCELLED' }
const labels = { screenshot: '화면 이미지', trace: 'Playwright Trace', network: '네트워크', console: '콘솔', pageerror: '페이지 오류' }
const escapeHtml = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;')
// Encode punctuation from free text, including table delimiters, raw HTML and link syntax.
const escapeMd = (s: string) => s.replace(/\s+/g, ' ').replace(/[^\p{L}\p{N} ]/gu, c => '&#' + c.codePointAt(0) + ';')

function content({ project, scenario, run, steps, summary, diagnostics: d }: RunReport) {
  const facts = [
    ['프로젝트', project.name], ['시나리오 버전', String(scenario.revision)], ['실행 ID', run.id],
    ['시작', run.startedAt ?? '시작 전 중단'], ['종료', run.completedAt], ['소요 시간', run.durationMs + ' ms'],
  ]
  if (scenario.requirements) facts.push(['요구사항', scenario.requirements])
  if (run.failureKind) facts.push(['실패 분류', run.failureKind])
  if (run.error) facts.push(['실패 원인', runMessages[run.error]])
  return {
    title: scenario.title, state: states[run.status], facts,
    counts: '전체 ' + summary.total + ' / 성공 ' + summary.passed + ' / 실패 ' + summary.failed + ' / 건너뜀 ' + summary.skipped,
    headers: ['단계', '동작', '결과', '시간', '오류'],
    rows: steps.map((s, i) => [String(i + 1), s.action, states[s.status], s.durationMs == null ? '—' : s.durationMs + ' ms',
      s.error ? runMessages[s.error] : '']),
    diagnostics: d ? '콘솔 경고 ' + d.consoleWarnings + '건 / 콘솔 오류 ' + d.consoleErrors + '건 / 페이지 오류 ' +
      d.pageErrors + '건 / 요청 실패 ' + d.failedRequests + '건 / HTTP 오류 ' + d.httpErrors + '건 / 생략 ' + d.dropped + '건'
      : '진단 기록을 확인할 수 없습니다.',
  }
}

export function markdown(report: RunReport) {
  const c = content(report)
  return [
    '# ' + escapeMd(c.title), '', '**' + c.state + '**', '',
    ...c.facts.map(([key, value]) => '- ' + key + ' — ' + (key === '프로젝트' || key === '요구사항' ? escapeMd(value) : value)),
    '', '## 단계별 결과', '', c.counts, '', '| ' + c.headers.join(' | ') + ' |', '|---|---|---|---|---|',
    ...c.rows.map(row => '| ' + row.join(' | ') + ' |'),
    '', '## 진단 기록', '', c.diagnostics, '', '## 실행 증거', '',
    ...report.evidence.map(e => '- [' + labels[e.type] + '](' + e.href + ')'),
    '', ...report.warnings.map(text => '> ' + text + '\n'),
  ].join('\n')
}

export function html(report: RunReport) {
  const c = content(report)
  const e = escapeHtml
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'">
<meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Proofkit — ${e(c.title)}</title><style>
:root{--ink:#182138;--line:#dce1eb;--accent:#4638cd;--danger:#b32631;--success:#106348;--sans:system-ui,sans-serif}
body{margin:3rem auto;max-width:54rem;padding:0 5%;color:var(--ink);font:1rem/1.6 var(--sans);overflow-wrap:anywhere}
a,header{color:var(--accent)}a:focus-visible{outline:3px solid currentColor}
header,h1{border-bottom:1px solid var(--line);padding-bottom:1rem}h2{margin-top:2rem}
strong{color:var(--success)}strong[data-state="FAIL"],strong[data-state="CANCELLED"]{color:var(--danger)}
dl{display:grid;grid-template-columns:7rem minmax(0,1fr);gap:.5rem}dd{margin:0;white-space:pre-wrap}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{text-align:left;padding:.5rem;border-bottom:1px solid var(--line)}
@media(max-width:540px){td,th{padding:.25rem;font-size:.8rem}dl{grid-template-columns:5rem minmax(0,1fr)}}
@media print{body{margin:0;padding:0;font-size:10pt}tr{break-inside:avoid}h2{break-after:avoid}}
</style></head><body><header>Proofkit / Chromium 실행 보고서</header>
<h1><strong data-state="${c.state}">${c.state}</strong> ${e(c.title)}</h1>
<dl>${c.facts.map(([k,v]) => '<dt>' + k + '</dt><dd>' + e(v) + '</dd>').join('')}</dl>
<h2>단계별 결과</h2><p>${c.counts}</p><table><thead><tr>${c.headers.map(h => '<th scope="col">' + h + '</th>').join('')}</tr></thead>
<tbody>${c.rows.map(row => '<tr>' + row.map(v => '<td>' + e(v) + '</td>').join('') + '</tr>').join('')}</tbody></table>
<h2>진단 기록</h2><p>${c.diagnostics}</p><h2>실행 증거</h2>
<ul>${report.evidence.map(item => '<li><a href="' + e(item.href) + '">' + labels[item.type] + '</a></li>').join('')}</ul>
${report.warnings.map(text => '<p>' + e(text) + '</p>').join('')}</body></html>`
}
