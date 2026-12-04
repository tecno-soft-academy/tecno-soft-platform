#!/bin/bash
set -u
B=${BASE:-https://tecno-soft-academy.vercel.app}
J=/tmp/jpay; rm -f $J
curl -s -b $J -c $J -o /tmp/p1.html "$B/register?course=1"
T=$(grep -o 'name="_csrf" value="[^"]*"' /tmp/p1.html | head -1 | sed 's/.*value="//;s/"//')
curl -s -b $J -c $J -o /dev/null -X POST "$B/register" \
  --data-urlencode "_csrf=$T" --data-urlencode "name=Pay Check" \
  --data-urlencode "email=paycheck@test.local" --data-urlencode "password=Secret123"
curl -s -b $J -o /tmp/p2.html -w 'pay page=%{http_code}\n' "$B/pay/1"
echo "instapay number hits: $(grep -o '01284439803' /tmp/p2.html | wc -l)"
echo "vodafone number hits: $(grep -o '01284439803' /tmp/p2.html | wc -l)"
echo "old placeholders left: $(grep -o '01000000000\|amr@instapay' /tmp/p2.html | wc -l)"
