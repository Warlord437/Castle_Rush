#!/bin/sh
# tick.sh <ID> "<progress line>": tick the CHECKLIST box and add one PROGRESS log line.
set -e
id="$1"; line="$2"
# Definition of done: never tick on a red build.
npm run --silent check >/dev/null && npm run --silent lint >/dev/null && npm test --silent >/dev/null 2>&1 || { echo "check, lint or test failed: not ticking $id" >&2; exit 1; }
sed -i "s/^- \[ \] \*\*$id\*\*/- [x] **$id**/" docs/CHECKLIST.md
grep -q "^- \[x\] \*\*$id\*\*" docs/CHECKLIST.md
python3 - "$id" "$line" <<'PY'
import sys, re
p = 'PROGRESS.md'; s = open(p).read()
entry = f"- 2026-12-13 {sys.argv[1]}: {sys.argv[2]}\n"
s = s.replace("(One line per task: date, task id, what changed, how it was verified.)\n", "(One line per task: date, task id, what changed, how it was verified.)\n\n", 1) if "\n- 2026" not in s else s
s = s.rstrip('\n') + '\n' + entry
open(p, 'w').write(s)
PY
