#!/usr/bin/env bash
# End-to-end smoke test for the SetuServe API.
set -u

# Reset the database to a known seeded state so the suite is repeatable and
# order-independent. Set RESET_DB=0 to run against the current database.
if [ "${RESET_DB:-1}" = "1" ]; then
  cd "$(dirname "$0")/.."
  php artisan migrate:fresh --seed --force >/dev/null 2>&1 || { echo "database reset failed"; exit 1; }
  cd - >/dev/null
fi
BASE="http://127.0.0.1:8000/api/v1"
PASS=0; FAIL=0
declare -a FAILURES=()

check() { # name expected actual
  if [ "$2" == "$3" ]; then PASS=$((PASS+1)); printf "  ok   %-52s %s\n" "$1" "$3";
  else FAIL=$((FAIL+1)); FAILURES+=("$1 (expected $2, got $3)"); printf "  FAIL %-52s expected=%s got=%s\n" "$1" "$2" "$3"; fi
}
code() { curl -s -o /tmp/body.json -w "%{http_code}" "$@"; }

echo "== 1. Public endpoints =="
check "GET public/settings" 200 "$(code $BASE/public/settings)"
check "GET public/services" 200 "$(code $BASE/public/services)"
check "GET public/blog" 200 "$(code $BASE/public/blog)"
check "GET public/faqs" 200 "$(code $BASE/public/faqs)"
check "GET public/testimonials" 200 "$(code $BASE/public/testimonials)"
check "GET public/stats/summary" 200 "$(code $BASE/public/stats/summary)"

echo "== 2. Auth =="
check "POST auth/login (wrong password -> 401)" 401 "$(code -X POST $BASE/auth/login -H 'Content-Type: application/json' -d '{"email":"admin@setuserve.in","password":"wrong"}')"
ADMIN_TOKEN=$(curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' -d '{"email":"admin@setuserve.in","password":"SetuServe@2026"}' | python3 -c 'import sys,json;print(json.load(sys.stdin).get("token",""))')
[ -n "$ADMIN_TOKEN" ] && { PASS=$((PASS+1)); echo "  ok   admin login issued token"; } || { FAIL=$((FAIL+1)); FAILURES+=("admin login token"); echo "  FAIL admin login issued token"; }
PARTNER_TOKEN=$(curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' -d '{"email":"partner@setuserve.in","password":"SetuServe@2026"}' | python3 -c 'import sys,json;print(json.load(sys.stdin).get("token",""))')
[ -n "$PARTNER_TOKEN" ] && { PASS=$((PASS+1)); echo "  ok   partner login issued token"; } || { FAIL=$((FAIL+1)); FAILURES+=("partner login token"); echo "  FAIL partner login issued token"; }
RM_TOKEN=$(curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' -d '{"email":"rm@setuserve.in","password":"SetuServe@2026"}' | python3 -c 'import sys,json;print(json.load(sys.stdin).get("token",""))')

AUTH="Authorization: Bearer $ADMIN_TOKEN"
PAUTH="Authorization: Bearer $PARTNER_TOKEN"
RMAUTH="Authorization: Bearer $RM_TOKEN"

check "GET auth/me" 200 "$(code $BASE/auth/me -H "$AUTH")"
check "GET auth/me without token -> 401" 401 "$(code $BASE/auth/me)"
check "GET partners without token -> 401" 401 "$(code $BASE/partners)"

echo "== 3. Role scoping / authorization =="
check "partner GET /partners (own only)" 200 "$(code $BASE/partners -H "$PAUTH")"
PARTNER_COUNT=$(python3 -c 'import json;d=json.load(open("/tmp/body.json"));print(d["meta"]["total"])' 2>/dev/null || echo -1)
check "partner sees exactly 1 partner record" 1 "$PARTNER_COUNT"
check "partner GET /partners (admin sees all)" 200 "$(code $BASE/partners -H "$AUTH")"
ADMIN_COUNT=$(python3 -c 'import json;d=json.load(open("/tmp/body.json"));print(d["meta"]["total"])' 2>/dev/null || echo -1)
check "admin sees all partners" 1 "$ADMIN_COUNT"

# Create a second partner as admin, then confirm the retail partner still only sees its own.
curl -s -o /dev/null -X POST $BASE/partners -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"business_name":"Scope Test Centre","owner_name":"Scope Owner","mobile":"9888777666","centre_type":"CSC Centre","state":"Maharashtra","district":"Pune"}'
check "admin partner list after creating a second partner" 200 "$(code $BASE/partners -H "$AUTH")"
ADMIN_COUNT=$(python3 -c 'import json;d=json.load(open("/tmp/body.json"));print(d["meta"]["total"])' 2>/dev/null || echo -1)
check "admin now sees 2 partners" 2 "$ADMIN_COUNT"
check "partner list re-check" 200 "$(code $BASE/partners -H "$PAUTH")"
PARTNER_COUNT=$(python3 -c 'import json;d=json.load(open("/tmp/body.json"));print(d["meta"]["total"])' 2>/dev/null || echo -1)
check "partner still sees only its own 1 partner" 1 "$PARTNER_COUNT"

echo "== 4. Services and forms =="
check "GET /services" 200 "$(code $BASE/services -H "$AUTH")"
check "GET /services/categories" 200 "$(code $BASE/services/categories -H "$AUTH")"
check "GET /forms" 200 "$(code $BASE/forms -H "$AUTH")"
check "GET /forms/1" 200 "$(code $BASE/forms/1 -H "$AUTH")"
check "POST /forms/ai-generate (draft only)" 201 "$(code -X POST $BASE/forms/ai-generate -H "$AUTH" -H 'Content-Type: application/json' -d '{"prompt":"Personal loan application for salaried applicants"}')"
AI_FORM_ID=$(python3 -c 'import json;d=json.load(open("/tmp/body.json"));print(d.get("data",{}).get("draft_id",""))' 2>/dev/null || echo "")
[ -n "$AI_FORM_ID" ] && { PASS=$((PASS+1)); echo "  ok   AI form generated as draft id=$AI_FORM_ID"; } || { FAIL=$((FAIL+1)); FAILURES+=("ai-generate"); echo "  FAIL AI form generated"; }
check "AI draft is NOT published" 200 "$(code $BASE/forms/$AI_FORM_ID -H "$AUTH")"
AI_STATUS=$(python3 -c 'import json;d=json.load(open("/tmp/body.json"));print(d.get("data",{}).get("form",{}).get("status",""))' 2>/dev/null || echo "")
check "AI form status = draft" "draft" "$AI_STATUS"

echo "== 5. Wallet =="
# The wallet recharge endpoint must refuse to create a live gateway order while
# the payment gateway is unconfigured, so clear any credentials left behind by
# another test run first. This keeps the suite order-independent.
curl -s -o /dev/null -X PUT $BASE/settings/payment -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"settings":{"razorpay_key_id":"","razorpay_key_secret":""}}'

check "GET /wallet (partner)" 200 "$(code $BASE/wallet -H "$PAUTH")"
check "GET /wallet/transactions" 200 "$(code $BASE/wallet/transactions -H "$PAUTH")"
check "GET /wallet/statement" 200 "$(code $BASE/wallet/statement -H "$PAUTH")"
check "POST /wallet/recharge (gateway not configured -> 202)" 202 "$(code -X POST $BASE/wallet/recharge -H "$PAUTH" -H 'Content-Type: application/json' -d '{"amount":500}')"
check "POST /wallet/recharge below minimum -> 422" 422 "$(code -X POST $BASE/wallet/recharge -H "$PAUTH" -H 'Content-Type: application/json' -d '{"amount":10}')"
check "POST /wallet/recharge/verify unknown order -> 404" 404 "$(code -X POST $BASE/wallet/recharge/verify -H "$PAUTH" -H 'Content-Type: application/json' -d '{"razorpay_order_id":"order_unknown","razorpay_payment_id":"pay_x","razorpay_signature":"bad"}')"

echo "== 6. Commission =="
check "GET /commission" 200 "$(code $BASE/commission -H "$AUTH")"
check "GET /commission/summary" 200 "$(code $BASE/commission/summary -H "$AUTH")"
check "GET /commission/configurations" 200 "$(code $BASE/commission/configurations -H "$AUTH")"
check "GET /commission/payouts" 200 "$(code $BASE/commission/payouts -H "$AUTH")"
check "GET /commission/wallet-statement" 200 "$(code $BASE/commission/wallet-statement -H "$AUTH")"

echo "== 7. Applications =="
check "GET /applications (admin)" 200 "$(code $BASE/applications -H "$AUTH")"
check "GET /applications/queue" 200 "$(code $BASE/applications/queue -H "$AUTH")"
check "POST /applications without consent -> 422" 422 "$(code -X POST $BASE/applications -H "$PAUTH" -H 'Content-Type: application/json' -d '{"customer":{"name":"Test","mobile":"9999999999"},"service_id":1}')"
check "POST /applications without communication target -> 422" 422 "$(code -X POST $BASE/applications -H "$PAUTH" -H 'Content-Type: application/json' -d '{"customer":{"name":"Test","mobile":"9999999999"},"service_id":1,"consent":true}')"
check "POST /applications without communication confirmation -> 422" 422 "$(code -X POST $BASE/applications -H "$PAUTH" -H 'Content-Type: application/json' -d '{"customer":{"name":"Test","mobile":"9999999999"},"service_id":1,"consent":true,"communication_target":"customer"}')"
check "POST /applications with an invalid communication target -> 422" 422 "$(code -X POST $BASE/applications -H "$PAUTH" -H 'Content-Type: application/json' -d '{"customer":{"name":"Test","mobile":"9999999999"},"service_id":1,"consent":true,"communication_target":"someone-else","communication_confirmed":true}')"
check "POST /applications insufficient wallet -> 422" 422 "$(code -X POST $BASE/applications -H "$PAUTH" -H 'Content-Type: application/json' -d '{"customer":{"name":"Test","mobile":"9999999999"},"service_id":2,"consent":true,"communication_target":"customer","communication_confirmed":true}')"

echo "== 8. Customers, blog, tickets, settings, reports =="
check "GET /customers" 200 "$(code $BASE/customers -H "$AUTH")"
check "GET /blog" 200 "$(code $BASE/blog -H "$AUTH")"
check "GET /blog/categories" 200 "$(code $BASE/blog/categories -H "$AUTH")"
check "GET /tickets" 200 "$(code $BASE/tickets -H "$AUTH")"
check "GET /notifications" 200 "$(code $BASE/notifications -H "$AUTH")"
check "GET /settings/application" 200 "$(code $BASE/settings/application -H "$AUTH")"
check "GET /audit-logs" 200 "$(code $BASE/audit-logs -H "$AUTH")"
for t in partners applications service-charges wallet commission payouts disbursements rm-workload agents tickets; do
  check "GET /reports/$t" 200 "$(code $BASE/reports/$t -H "$AUTH")"
done
check "GET /dashboard (admin)" 200 "$(code $BASE/dashboard -H "$AUTH")"
check "GET /dashboard/charts" 200 "$(code $BASE/dashboard/charts -H "$AUTH")"

echo "== 9. Tracking =="
check "POST /public/track with wrong mobile -> 404" 404 "$(code -X POST $BASE/public/track -H 'Content-Type: application/json' -d '{"application_code":"SS-APP-2026-000001","mobile":"0000000000"}')"

echo
echo "PASS: $PASS   FAIL: $FAIL"
if [ ${#FAILURES[@]} -gt 0 ] 2>/dev/null; then printf "Failures:\n - %s\n" "${FAILURES[@]+"${FAILURES[@]}"}"; fi
exit $([ $FAIL -eq 0 ] && echo 0 || echo 1)
