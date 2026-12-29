#!/bin/bash
cd "$(dirname "$0")"
bash start_stub.sh > /dev/null
E2E_MODE=${1:-dark} E2E_LANG=${2:-en} E2E_W=${3:-1280} python3 -u axe_all.py
