#!/bin/bash
set -u
B=${BASE:-http://127.0.0.1:3994}
ask() {
  printf '%s -> ' "$1"
  curl -s -X POST "$B/assistant" -H 'Content-Type: application/json' \
    --data-binary "$(python3 -c "import json,sys;print(json.dumps({'q':sys.argv[1]}))" "$1")" \
    | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('source'), '|', (d.get('answer') or '').replace(chr(10),' / ')[:150])"
}
ask "بكام كورس بايثون؟"
ask "إزاي أدفع؟"
ask "عندكم كورسات مجانية؟"
ask "رقم الواتساب ايه؟"
ask "السلام عليكم"
ask "asdkjqwe zxc"
echo "--- widget present: $(curl -s "$B/" | grep -c 'ai-fab')"
echo "--- assistant.js served: $(curl -s -o /dev/null -w '%{http_code}' "$B/public/assistant.js")"
