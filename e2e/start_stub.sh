#!/bin/bash
cd "$(dirname "$0")"
for p in $(pgrep -f "[n]ode stub-api"); do kill "$p" 2>/dev/null; done
sleep 0.5
setsid nohup node stub-api.js > /tmp/stub.log 2>&1 < /dev/null &
sleep 1.2
curl -s -X POST localhost:5055/api/auth/register -H 'Content-Type: application/json' -d '{"fullName":"Test Citizen","email":"c@example.test","password":"Str0ng!Passw0rd-2"}' > /dev/null
echo started
