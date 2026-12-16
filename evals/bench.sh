#!/usr/bin/env bash
# Cheap benchmark pass for tuning /chitchat configure parameters.
# Usage: evals/bench.sh [--set name=value ...] [--full] [-- extra eval args]
#   default: chit-chat arm only, 1 run per case, Sonnet, $2 ceiling
#   --full:  both arms, 3 runs, session default model, $10 ceiling (for final comparisons)
set -euo pipefail
cd "$(dirname "$0")/.."

sets=() full=0 extra=()
while [ $# -gt 0 ]; do
  case "$1" in
    --set) sets+=(--set "$2"); shift 2 ;;
    --full) full=1; shift ;;
    --) shift; extra=("$@"); break ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

python3 evals/build_cases.py "${sets[@]}" >/dev/null
trap 'python3 evals/build_cases.py >/dev/null' EXIT

if [ "$full" = 1 ]; then
  args=(--runs 3 --max-cost-usd 10)
  cases=('*-chit-chat' '*-mommy')
else
  args=(--runs 1 --model sonnet --max-cost-usd 2)
  cases=('*-chit-chat')
fi

# Bash cases need the sandbox backend; Nix supplies it when it is missing.
for c in "${cases[@]}"; do
  nix-shell -p socat bubblewrap --run \
    "claude plugin eval . --ablation none -j 4 --allow-tools Bash --case '$c' ${args[*]} ${extra[*]:-}"
done
