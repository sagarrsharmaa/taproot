#!/bin/zsh
# Assemble the hackathon submission folder (../submission) from this repo. Everything stays local.
#   npm run package            # verify (typecheck, tests, content, build), then package
#   npm run package -- --fast  # skip the verification step
set -euo pipefail
cd "${0:A:h}/.."
OUT="${0:A:h}/../../submission"
mkdir -p "$OUT"

if [[ "${1:-}" != "--fast" ]]; then
  echo "› Verifying: typecheck, tests, content, build"
  npx tsc -b --noEmit
  npx vitest run --reporter=dot
  npm run -s validate:content
  npm run -s build
fi

echo "› Write-up (Markdown + images + PDF)"
cp docs/WRITEUP.md "$OUT/WRITEUP.md"
if [[ -d docs/img ]]; then rm -rf "$OUT/img"; cp -R docs/img "$OUT/img"; fi
npx tsx scripts/writeup-pdf.mts --in docs/WRITEUP.md --out "$OUT/Taproot-writeup.pdf"

echo "› Source archive (no node_modules, dist or caches)"
rm -f "$OUT/taproot-source.zip"
zip -qr "$OUT/taproot-source.zip" . \
  -x 'node_modules/*' 'dist/*' 'test-results/*' 'playwright-report/*' '.git/*' \
     '*.tsbuildinfo' '*.DS_Store' '.env' '.env.*' 'scripts/demo-video/_*'

echo "› Done:"
ls -lh "$OUT" | awk 'NR>1 {printf "  %-28s %s\n", $9, $5}'
grep -oE '<[A-Z][A-Z0-9_]*_URL>' docs/WRITEUP.md README.md 2>/dev/null | sort -u | sed 's/^/  ⚠ still a placeholder: /' || true
