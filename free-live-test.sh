#!/bin/bash
set -u
B=${BASE:-https://tecno-soft-academy.vercel.app}
J=/tmp/jl; rm -f $J
curl -s -b $J -c $J -o /tmp/k1.html "$B/register?course=5"
T=$(grep -o 'name="_csrf" value="[^"]*"' /tmp/k1.html | head -1 | sed 's/.*value="//;s/"//')
echo "register: $(curl -s -b $J -c $J -o /dev/null -w '%{http_code} -> %{redirect_url}' -X POST "$B/register" \
  --data-urlencode "_csrf=$T" --data-urlencode "name=Free Check2" \
  --data-urlencode "email=free2check@test.local" --data-urlencode "password=Secret123" \
  --data-urlencode "course=5" | head -c 120)"
echo "learn5: $(curl -s -b $J -o /dev/null -w '%{http_code} -> %{redirect_url}' "$B/learn/5")"
LID=$(curl -s -b $J -o /dev/null -w '%{redirect_url}' "$B/learn/5" | grep -o '[0-9]*$')
echo "lesson=$LID"
curl -s -b $J -o /tmp/k2.html -w 'player=%{http_code}\n' "$B/learn/5/$LID"
echo "stream refs: $(grep -o '/stream/[0-9]*' /tmp/k2.html | head -2 | tr '\n' ' ')"
echo "watermark: $(grep -c 'wm-\|watermark' /tmp/k2.html)"
echo "pay5: $(curl -s -b $J -o /dev/null -w '%{http_code} -> %{redirect_url}' "$B/pay/5" | head -c 120)"
echo "pay1: $(curl -s -b $J -o /dev/null -w '%{http_code}' "$B/pay/1")"
