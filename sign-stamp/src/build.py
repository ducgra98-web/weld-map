#!/usr/bin/env python3
"""Ghép app.html + thư viện (pdf.js 3.11.174, pdf-lib 1.17.1) + kho Job dùng chung -> ../index.html
Dùng: python3 build.py <thư mục chứa pdfjs-dist và pdf-lib đã giải nén từ npm pack>"""
import sys, os, re
here = os.path.dirname(os.path.abspath(__file__)); libs = sys.argv[1]
rd = lambda p: open(p, encoding='utf-8').read()
safe = lambda s: s.replace('</script', '<\\/script')
app = rd(os.path.join(here, 'app.html'))
pdfjs = rd(os.path.join(libs, 'pdfjs-dist-3.11.174/package/build/pdf.min.js'))
worker = rd(os.path.join(libs, 'pdfjs-dist-3.11.174/package/build/pdf.worker.min.js'))
pdflib = rd(os.path.join(libs, 'pdf-lib-1.17.1/package/dist/pdf-lib.min.js'))
hub = rd(os.path.join(here, '..', '..', 'index.html'))
i = hub.index('/* ===== Kho Job dùng chung'); i = hub.rindex('<script>', 0, i); j = hub.index('</script>', i) + 9
job = hub[i:j]
out = app.replace('/*__PDFJS__*/', safe(pdfjs), 1).replace('/*__PDFJS_WORKER__*/', safe(worker), 1).replace('/*__PDFLIB__*/', safe(pdflib), 1).replace('<!--__JOBSTORE__-->', job, 1)
open(os.path.join(here, '..', 'index.html'), 'w', encoding='utf-8').write(out)
print('built', len(out), 'bytes')
