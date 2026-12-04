#!/bin/bash
# Free-course flow test (local server on PORT, or BASE for a live host)
set -u
PORT=${PORT:-3995}
B=${BASE:-http://127.0.0.1:$PORT}
J=/tmp/jfree
rm -f $J
curl -s -b $J -c $J -o /tmp/g1.html "$B/register?course=5"
T=$(grep -o 'name="_csrf" value="[^"]*"' /tmp/g1.html | head -1 | sed 's/.*value="//;s/"//')
curl -s -b $J -c $J -o /dev/null -D /tmp/gh -X POST "$B/register" \
  --data-urlencode "_csrf=$T" --data-urlencode "name=Free Student" \
  --data-urlencode "email=free-$(date +%s)@test.local" --data-urlencode "password=Secret123" \
  --data-urlencode "course=5"
echo "register into free course -> $(head -1 /tmp/gh | tr -d '\r') $(grep -i '^location' /tmp/gh | tr -d '\r' | head -c 80)"
curl -s -b $J -o /dev/null -w 'learn 5 = %{http_code}\n' "$B/learn/5"
curl -s -b $J -o /dev/null -w 'pay 5 (free) = %{http_code} -> %{redirect_url}\n' "$B/pay/5"
curl -s -b $J -o /tmp/g2.html "$B/courses/6"
T2=$(grep -o 'name="_csrf" value="[^"]*"' /tmp/g2.html | head -1 | sed 's/.*value="//;s/"//')
curl -s -b $J -c $J -o /dev/null -D /tmp/gh2 -X POST "$B/enroll/6" --data-urlencode "_csrf=$T2"
echo "enroll 6 -> $(head -1 /tmp/gh2 | tr -d '\r') $(grep -i '^location' /tmp/gh2 | tr -d '\r' | head -c 80)"
curl -s -b $J -o /dev/null -w 'learn 6 = %{http_code}\n' "$B/learn/6"
curl -s -b $J -o /dev/null -w 'pay paid course 1 = %{http_code}\n' "$B/pay/1"
curl -s -o /tmp/g3.html "$B/courses/7"
echo "course 7 phone shown: $(grep -c '01099321173' /tmp/g3.html)  free label: $(grep -c 'مجاني' /tmp/g3.html)"
