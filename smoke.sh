#!/bin/bash
# End-to-end smoke test for the Tecno Soft platform.
# Works against SQLite (no DATABASE_URL) or Postgres (DATABASE_URL set).
set -u
PORT=${PORT:-3999}
BASE=${BASE:-http://127.0.0.1:$PORT}
J=/tmp/cj-s; JA=/tmp/cj-a
rm -f $J $JA
fail=0
ck() { if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1 (want $2 got $3)"; fail=1; fi; }
code() { curl -s -o /tmp/body.smoke -w '%{http_code}' "$@"; }
token() { grep -o 'name="_csrf" value="[^"]*"' /tmp/body.smoke | head -1 | sed 's/.*value="//;s/"//'; }
loc() { curl -s -o /dev/null -w '%{redirect_url}' "$@"; }

ck "healthz" 200 "$(code "$BASE/healthz")"
ck "home" 200 "$(code -c $J "$BASE/")"
ck "courses" 200 "$(code -b $J -c $J "$BASE/courses")"
ck "register page" 200 "$(code -b $J -c $J "$BASE/register")"
ck "admin needs login" 302 "$(code -b $J "$BASE/admin")"
ck "css" 200 "$(code "$BASE/public/styles.css")"
ck "logo" 200 "$(code "$BASE/public/logo.jpg")"

# register a student (fresh csrf from the register page)
code -b $J -c $J "$BASE/register" >/dev/null
T=$(token)
ck "register student" 302 "$(code -b $J -c $J -X POST "$BASE/register" \
  --data-urlencode "_csrf=$T" --data-urlencode "name=طالب تجربة" \
  --data-urlencode "email=smoke-$(date +%s)@test.local" --data-urlencode "phone=01000000000" \
  --data-urlencode "password=Secret123" --data-urlencode "course=1")"
ck "dashboard as student" 200 "$(code -b $J -c $J "$BASE/dashboard")"
ck "inbox as student" 200 "$(code -b $J -c $J "$BASE/inbox")"
ck "account page" 200 "$(code -b $J -c $J "$BASE/account")"

# submit a manual payment
code -b $J -c $J "$BASE/pay/1" >/dev/null
T=$(token)
ck "submit payment" 302 "$(code -b $J -c $J -X POST "$BASE/pay/1" \
  --data-urlencode "_csrf=$T" --data-urlencode "method=instapay" \
  --data-urlencode "amount=1500" --data-urlencode "reference=REF123" \
  --data-urlencode "sender_phone=01000000000")"

# admin
code -c $JA -b $JA "$BASE/login" >/dev/null
T=$(token)
ck "admin login" 302 "$(code -c $JA -b $JA -X POST "$BASE/login" \
  --data-urlencode "_csrf=$T" --data-urlencode "email=${ADMIN_EMAIL:-admin@tecnosoft.academy}" \
  --data-urlencode "password=${ADMIN_PASSWORD:-TecnoSoft@2026}")"
ck "admin dashboard" 200 "$(code -b $JA -c $JA "$BASE/admin")"
ck "admin payments" 200 "$(code -b $JA -c $JA "$BASE/admin/payments")"
ck "admin students" 200 "$(code -b $JA -c $JA "$BASE/admin/students")"
ck "admin courses" 200 "$(code -b $JA -c $JA "$BASE/admin/courses")"
ck "admin messages" 200 "$(code -b $JA -c $JA "$BASE/admin/messages")"
ck "admin settings" 200 "$(code -b $JA -c $JA "$BASE/admin/settings")"

code -b $JA -c $JA "$BASE/admin/payments" >/dev/null
PID=$(grep -o '/admin/payments/[0-9]*/approve' /tmp/body.smoke | head -1 | grep -o '[0-9]*')
if [ -n "$PID" ]; then
  T=$(token)
  ck "approve payment" 302 "$(code -b $JA -c $JA -X POST "$BASE/admin/payments/$PID/approve" --data-urlencode "_csrf=$T")"
else
  echo "FAIL no pending payment found"; fail=1
fi

ck "student course page" 200 "$(code -b $J -c $J "$BASE/courses/1")"
ck "student learn page" 200 "$(code -b $J -c $J "$BASE/learn/1/1")"

# admin sends a course message with a PDF attachment
printf 'ملف تجربة للاختبار\n' > /tmp/att.smoke.pdf
code -b $JA -c $JA "$BASE/admin/messages" >/dev/null
T=$(token)
ck "send course message" 302 "$(code -b $JA -c $JA -X POST "$BASE/admin/messages" \
  -F "_csrf=$T" -F "audience=course" -F "course_id=1" \
  -F "subject=رسالة تجربة" -F "text=نص الرسالة" \
  -F "files=@/tmp/att.smoke.pdf;type=application/pdf")"
ck "student inbox" 200 "$(code -b $J -c $J "$BASE/inbox")"
MID=$(grep -o '/inbox/[0-9]*' /tmp/body.smoke | head -1 | grep -o '[0-9]*')
if [ -n "$MID" ]; then
  ck "student message page" 200 "$(code -b $J -c $J "$BASE/inbox/$MID")"
  FID=$(grep -o '/inbox/file/[0-9]*' /tmp/body.smoke | head -1 | grep -o '[0-9]*')
  ck "attachment download" 200 "$(code -b $J -c $J "$BASE/inbox/file/$FID")"
else
  echo "FAIL no message in inbox"; fail=1
fi

# protected stream token: unauthenticated access is refused
ck "stream refuses bad token" 403 "$(code "$BASE/stream/1?e=1&t=x")"

code -b $J -c $J "$BASE/dashboard" >/dev/null
T=$(token)
ck "logout" 302 "$(code -b $J -c $J -X POST "$BASE/logout" --data-urlencode "_csrf=$T")"
ck "dashboard after logout" 302 "$(code -b $J -c $J "$BASE/dashboard")"

rm -f /tmp/att.smoke.pdf
if [ $fail -eq 0 ]; then echo "SMOKE PASS"; else echo "SMOKE FAIL"; exit 1; fi
