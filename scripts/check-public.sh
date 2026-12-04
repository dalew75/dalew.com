#!/usr/bin/env bash
# Leak guard: this repo and site are public. Fails if published content names private hosts, ports or projects.
# Run before every preview: scripts/check-public.sh
set -euo pipefail
cd "$(dirname "$0")/.."

# What visitors get: the content files, static files and (after `npm run build`) the rendered pages.
targets=(content public)
[[ -d .next/server/app ]] && targets+=(.next/server/app)
fail=0

check() {
  local label=$1 pattern=$2
  local hits
  hits=$(grep -rnoIE ".{0,50}($pattern).{0,30}" "${targets[@]}" --include='*.md' --include='*.html' --include='*.txt' --include='*.json' --exclude-dir=oauth 2>/dev/null || true)
  if [[ -n $hits ]]; then
    echo "✗ $label"
    echo "$hits" | sed 's/^/    /'
    fail=1
  fi
}

check 'port numbers in text (":8443", "localhost:3000")' '(localhost|127\.0\.0\.1|[a-z]| ):[0-9]{4,5}\b'
check 'private hostnames' '\b(fairyboo\.art:|tailnet|\.ts\.net|gitbackup|preview-[a-z-]+\.devheap\.com)'
check 'private projects' '\b(trader-agent|option-slots|chief-of-staff|talent-agent|clipboard-history|speaker-recognition|blink-clips|desk-beacon)\b'

if (( fail )); then
  echo "check-public: fix the lines above before publishing."
  exit 1
fi
echo "check-public: ok"
