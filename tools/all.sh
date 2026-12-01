#!/usr/bin/env bash
# Full regression suite (dev server on :5173 must be running).
set -u
cd "$(dirname "$0")/.."
fail=0
run() { local name=$1; shift; if out=$("$@" 2>&1); then echo "PASS $name"; else echo "FAIL $name"; echo "$out" | tail -5; fail=1; fi; }
run smoke      env Q=2 PLAY=3000 node tools/test.cjs
run touch      node tools/touch.cjs
run boss       bash -c 'node tools/boss.cjs | grep -q "^menu \[\]"'
run carrier    bash -c 'node tools/carrier.cjs | grep -q "\[\]"'
run lancer     bash -c 'node tools/lancer.cjs | grep -q "\[\]$"'
run warden     bash -c 'node tools/warden.cjs | grep -q "w: false"'
run continue   bash -c 'node tools/continue.cjs | grep -q "wave: 4"'
run initials   bash -c 'node tools/initials.cjs | grep -q "CVF"'
run difficulty bash -c 'node tools/diff.cjs | grep -q "lvl: 2"'
run audio      bash -c 'node tools/audio.cjs | grep -q running'
run overdrive node tools/overdrive.cjs
run drs        bash -c 'node tools/drs.cjs | grep -q "\[\]$"'
run mercy      node tools/mercy.cjs
run motion     node tools/motion.cjs
run overflow   node tools/overflow.cjs
run gems       node tools/gems.cjs
run normals    node tools/nan.cjs
run nobob      node tools/nobob.cjs
run soak       bash -c 'SECS=20 node tools/soak.cjs | tail -1 | grep -q "no errors"'
exit $fail
