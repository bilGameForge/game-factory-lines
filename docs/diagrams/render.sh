#!/usr/bin/env bash
# Render diagram scripts to SVG + PNG beside the sources.
# Usage: render.sh [dir|script] [--lint]
# Locates diagrams-as-code via $DIAGRAMS_AS_CODE (a checkout) or an installed `diagrams-as-code`.
set -euo pipefail
export PYTHONDONTWRITEBYTECODE=1
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
target="${1:-$here}"
mode="render"
for a in "$@"; do [ "$a" = "--lint" ] && mode="lint"; done
[ "${target:-}" = "--lint" ] && target="$here"

if [ -n "${DIAGRAMS_AS_CODE:-}" ]; then
  run=(uv run --project "$DIAGRAMS_AS_CODE" diagrams-as-code)
elif command -v diagrams-as-code >/dev/null 2>&1; then
  run=(diagrams-as-code)
else
  echo "error: set DIAGRAMS_AS_CODE to a diagrams-as-code checkout, or install diagrams-as-code" >&2
  exit 2
fi

targets=()
if [ -d "$target" ]; then
  while IFS= read -r f; do targets+=("$f"); done < <(find "$target" -name '[0-9][0-9]_*.py' | sort)
else
  targets=("$target")
fi

rc=0
for f in "${targets[@]}"; do
  if [ "$mode" = "lint" ]; then
    "${run[@]}" lint "$f" || rc=1
  else
    "${run[@]}" render "$f" --out "$(dirname "$f")" --format svg,png
  fi
done
exit $rc
