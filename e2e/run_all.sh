#!/bin/bash
# Linux/macOS helper: starts the stand-in API on a fresh state, runs the browser suite, stops the stand-in API.
cd "$(dirname "$0")"
for p in $(pgrep -f "[n]ode stub-api"); do kill "$p" 2>/dev/null; done
sleep 0.5
setsid nohup node stub-api.js > /tmp/stub.log 2>&1 < /dev/null &
sleep 1.5
python3 -u run_e2e.py
code=$?
for p in $(pgrep -f "[n]ode stub-api"); do kill "$p" 2>/dev/null; done
exit $code
