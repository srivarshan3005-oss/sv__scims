#!/bin/bash
cd "$(dirname "$0")"
bash start_stub.sh > /dev/null
for combo in "light en 1280" "dark en 1280" "light ta 1280" "light en 390" "dark ta 390"; do
  set -- $combo
  E2E_MODE=$1 E2E_LANG=$2 E2E_W=$3 python3 -u axe_all.py
done
