#!/usr/bin/env bash
# Acceptance tests for the SetuServe UPI QR collection system.
# Exercises: merchant configuration, dynamic order-wise QR generation, the
# public checkout page, customer UTR submission, CSV statement import and
# reconciliation, automatic wallet credit, duplicate protection, expiry,
# refunds and the authorized notification feed.
set -u

if [ "${RESET_DB:-1}" = "1" ]; then
  cd "$(dirname "$0")/.."
  php artisan migrate:fresh --seed --force >/dev/null 2>&1 || { echo "database reset failed"; exit 1; }
  cd - >/dev/null
fi

BASE="http://127.0.0.1:8000/api/v1"
PASS=0; FAIL=0
declare -a FAILURES=()
WORK=$(mktemp -d)

check() {
  if [ "$2" == "$3" ]; then PASS=$((PASS+1)); printf "  ok   %-58s %s\n" "$1" "$3";
  else FAIL=$((FAIL+1)); FAILURES+=("$1 (expected $2, got $3)"); printf "  FAIL %-58s expected=%s got=%s\n" "$1" "$2" "$3"; fi
}
code() { curl -s -o "$WORK/body.json" -w "%{http_code}" "$@"; }
jqp() { python3 -c "import json;d=json.load(open('$WORK/body.json'));print($1)" 2>/dev/null || echo ""; }

ADMIN=$(curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"admin@setuserve.in","password":"SetuServe@2026"}' \
  | python3 -c 'import sys,json;print(json.load(sys.stdin).get("token",""))')
PARTNER=$(curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"partner@setuserve.in","password":"SetuServe@2026"}' \
  | python3 -c 'import sys,json;print(json.load(sys.stdin).get("token",""))')

AUTH="Authorization: Bearer $ADMIN"
PAUTH="Authorization: Bearer $PARTNER"

[ -n "$ADMIN" ] && { PASS=$((PASS+1)); echo "  ok   admin token issued"; } || { FAIL=$((FAIL+1)); FAILURES+=("admin token"); echo "  FAIL admin token"; }
[ -n "$PARTNER" ] && { PASS=$((PASS+1)); echo "  ok   partner token issued"; } || { FAIL=$((FAIL+1)); FAILURES+=("partner token"); echo "  FAIL partner token"; }

echo "== 1. Merchant configuration =="
check "GET /upi/settings (admin)" 200 "$(code $BASE/upi/settings -H "$AUTH")"
check "GET /upi/settings (partner -> 403)" 403 "$(code $BASE/upi/settings -H "$PAUTH")"
check "GET /upi/settings without token -> 401" 401 "$(code $BASE/upi/settings)"

check "PUT /upi/settings saves the merchant configuration" 200 "$(code -X PUT $BASE/upi/settings -H "$AUTH" \
  -H 'Content-Type: application/json' \
  -d '{"merchant_vpa":"setuserve@upi","merchant_name":"SetuServe","description":"SetuServe Collection","minimum_amount":100,"maximum_amount":100000,"expiry_minutes":30,"is_enabled":true,"instructions":"Pay using any UPI app.","reconciliation_window_days":7,"allow_customer_utr":true}')"

code $BASE/upi/settings -H "$AUTH" >/dev/null
check "merchant VPA persisted" "setuserve@upi" "$(jqp "next(f['value'] for f in d['data']['fields'] if f['key']=='merchant_vpa')")"
check "UPI collection enabled" "True" "$(jqp "d['data']['is_enabled']")"
check "collection configured" "True" "$(jqp "d['data']['is_configured']")"

check "PUT /upi/settings rejects an invalid VPA -> 422" 422 "$(code -X PUT $BASE/upi/settings -H "$AUTH" \
  -H 'Content-Type: application/json' -d '{"merchant_vpa":"not-a-vpa"}')"
check "PUT /upi/settings rejects max < min -> 422" 422 "$(code -X PUT $BASE/upi/settings -H "$AUTH" \
  -H 'Content-Type: application/json' -d '{"minimum_amount":5000,"maximum_amount":100}')"

echo "== 2. Dynamic order-wise QR =="
check "POST /upi/orders creates a wallet recharge order" 201 "$(code -X POST $BASE/upi/orders -H "$PAUTH" \
  -H 'Content-Type: application/json' -d '{"purpose":"wallet_recharge","amount":2500}')"
ORDER_NO=$(jqp "d['data']['order_no']")
ORDER_ID=$(jqp "d['data']['id']")
TOKEN=$(jqp "d['data']['access_token']")
REFERENCE=$(jqp "d['data']['reference_no']")
QR_SVG=$(jqp "len(d['data']['qr_svg'] or '')")
PAYLOAD=$(jqp "d['data']['upi_uri']")
echo "  ..  order=$ORDER_NO id=$ORDER_ID reference=$REFERENCE"

check "order reference uses the SSPAY format" "yes" "$(python3 -c "import re,sys;print('yes' if re.fullmatch(r'SSPAY\d{12}', sys.argv[1]) else 'no')" "$REFERENCE")"
check "QR SVG was generated locally" "yes" "$(python3 -c "import sys;print('yes' if int(sys.argv[1])>200 else 'no')" "$QR_SVG")"
check "QR payload carries the VPA" "yes" "$(python3 -c "import sys,urllib.parse;print('yes' if urllib.parse.unquote(sys.argv[1]).count('setuserve@upi')>=1 else 'no')" "$PAYLOAD")"
check "QR payload carries the exact amount" "yes" "$(python3 -c "import sys,urllib.parse;print('yes' if 'am=2500.00' in urllib.parse.unquote(sys.argv[1]) else 'no')" "$PAYLOAD")"
check "QR payload carries the unique reference" "yes" "$(python3 -c "import sys;print('yes' if sys.argv[2] in sys.argv[1] else 'no')" "$PAYLOAD" "$REFERENCE")"

check "POST /upi/orders below the minimum -> 422" 422 "$(code -X POST $BASE/upi/orders -H "$PAUTH" \
  -H 'Content-Type: application/json' -d '{"purpose":"wallet_recharge","amount":10}')"
check "POST /upi/orders above the maximum -> 422" 422 "$(code -X POST $BASE/upi/orders -H "$PAUTH" \
  -H 'Content-Type: application/json' -d '{"purpose":"wallet_recharge","amount":999999}')"
check "partner cannot raise a service charge order -> 403" 403 "$(code -X POST $BASE/upi/orders -H "$PAUTH" \
  -H 'Content-Type: application/json' -d '{"purpose":"service_payment","amount":500}')"

echo "== 3. Public checkout =="
check "GET /upi/checkout/{token}" 200 "$(code $BASE/upi/checkout/$TOKEN)"
check "checkout exposes the order number" "$ORDER_NO" "$(jqp "d['data']['order_no']")"
check "checkout masks the customer mobile" "yes" "$(jqp "'yes' if '*' in (d['data']['customer_mobile'] or 'xxxx') else 'no'")"
check "GET /upi/checkout/{token} with a bad token -> 404" 404 "$(code $BASE/upi/checkout/not-a-real-token)"

echo "== 4. Customer UTR submission (never proof of payment) =="
check "POST /upi/checkout/{token}/utr" 202 "$(code -X POST $BASE/upi/checkout/$TOKEN/utr \
  -H 'Content-Type: application/json' -d '{"utr":"UTR1234567890"}')"
check "order stays PENDING after a customer UTR" "pending" "$(jqp "d['data']['status']")"
check "customer UTR is not treated as paid" "no" "$(jqp "'yes' if d['data']['matched'] else 'no'")"

code $BASE/upi/checkout/$TOKEN >/dev/null
check "checkout still shows the order as pending" "pending" "$(jqp "d['data']['status']")"

check "POST /upi/checkout/{token}/utr with a short UTR -> 422" 422 "$(code -X POST $BASE/upi/checkout/$TOKEN/utr \
  -H 'Content-Type: application/json' -d '{"utr":"12"}')"
check "POST /upi/checkout/{token}/utr with symbols -> 422" 422 "$(code -X POST $BASE/upi/checkout/$TOKEN/utr \
  -H 'Content-Type: application/json' -d '{"utr":"UTR$12345"}')"

echo "== 5. Bank statement import and reconciliation =="
cat > "$WORK/statement.csv" <<CSV
Date,Description,UTR,Amount,Type
2026-12-06,UPI COLLECTION $REFERENCE,UTR1234567890,2500.00,Credit
CSV

check "POST /upi/imports uploads a statement" 201 "$(code -X POST $BASE/upi/imports -H "$AUTH" \
  -F "statement=@$WORK/statement.csv;type=text/csv" -F "process_now=1")"
IMPORT_ROWS=$(jqp "d['data']['result']['imported']")
IMPORT_MATCHED=$(jqp "d['data']['result']['matched']")
echo "  ..  imported=$IMPORT_ROWS matched=$IMPORT_MATCHED"
check "statement row imported" "1" "$IMPORT_ROWS"
check "statement row matched the open order" "1" "$IMPORT_MATCHED"

BAL=$(curl -s $BASE/wallet -H "$PAUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["balance"])')
check "wallet credited exactly 2500" "2500.00" "$BAL"

code $BASE/upi/orders -H "$AUTH" >/dev/null
ORDER_STATUS=$(jqp "[o['status'] for o in d['data'] if o['order_no']=='$ORDER_NO'][0]")
check "order is now PAID" "paid" "$ORDER_STATUS"
check "order carries the receipt number" "yes" "$(jqp "'yes' if [o['receipt_no'] for o in d['data'] if o['order_no']=='$ORDER_NO'][0] else 'no'")"

echo "== 6. Duplicate protection =="
cat > "$WORK/statement_dup.csv" <<CSV
Date,Description,UTR,Amount,Type
2026-12-06,UPI COLLECTION $REFERENCE,UTR1234567890,2500.00,Credit
CSV

check "re-importing the same statement" 201 "$(code -X POST $BASE/upi/imports -H "$AUTH" \
  -F "statement=@$WORK/statement_dup.csv;type=text/csv" -F "process_now=1")"
check "duplicate UTR detected" "1" "$(jqp "d['data']['result']['duplicates']")"
BAL2=$(curl -s $BASE/wallet -H "$PAUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["balance"])')
check "wallet balance unchanged by the duplicate" "2500.00" "$BAL2"

echo "== 7. Amount mismatch protection =="
cat > "$WORK/statement_bad.csv" <<CSV
Date,Description,UTR,Amount,Type
2026-12-06,PARTIAL PAYMENT,UTR9998887776,999.00,Credit
CSV

check "import a mismatching statement" 201 "$(code -X POST $BASE/upi/imports -H "$AUTH" \
  -F "statement=@$WORK/statement_bad.csv;type=text/csv" -F "process_now=1")"
check "mismatching row stays unmatched" "yes" "$(jqp "'yes' if d['data']['result']['unmatched']>=1 else 'no'")"
BAL3=$(curl -s $BASE/wallet -H "$PAUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["balance"])')
check "wallet balance unchanged by the mismatch" "2500.00" "$BAL3"

echo "== 8. Payment manager dashboard =="
check "GET /upi/dashboard" 200 "$(code $BASE/upi/dashboard -H "$AUTH")"
check "dashboard counts one paid order" "1" "$(jqp "d['data']['successful_payments']")"
check "dashboard counts one unmatched transaction" "1" "$(jqp "d['data']['unmatched_transactions']")"
check "dashboard totals the collected amount" "2500.00" "$(jqp "d['data']['total_amount_collected']")"
check "dashboard reports the wallet credits" "2500.00" "$(jqp "d['data']['wallet_credits']")"

check "GET /upi/orders" 200 "$(code $BASE/upi/orders -H "$AUTH")"
check "GET /upi/orders filters by status" 200 "$(code "$BASE/upi/orders?status=paid" -H "$AUTH")"
check "GET /upi/orders filters by UTR" 200 "$(code "$BASE/upi/orders?utr=UTR1234567890" -H "$AUTH")"
check "GET /upi/orders filters by amount" 200 "$(code "$BASE/upi/orders?amount=2500.00" -H "$AUTH")"
check "GET /upi/orders filters by date" 200 "$(code "$BASE/upi/orders?date_from=2026-12-01&date_to=2026-12-31" -H "$AUTH")"
check "GET /upi/orders filters by customer" 200 "$(code "$BASE/upi/orders?customer=Test" -H "$AUTH")"
check "GET /upi/orders filters by reference" 200 "$(code "$BASE/upi/orders?order_no=$REFERENCE" -H "$AUTH")"

check "GET /upi/imports" 200 "$(code $BASE/upi/imports -H "$AUTH")"
check "GET /upi/transactions" 200 "$(code $BASE/upi/transactions -H "$AUTH")"
check "GET /upi/transactions filters by status" 200 "$(code "$BASE/upi/transactions?status=unmatched" -H "$AUTH")"
check "GET /upi/logs" 200 "$(code $BASE/upi/logs -H "$AUTH")"
check "POST /upi/reconcile" 200 "$(code -X POST $BASE/upi/reconcile -H "$AUTH" -H 'Content-Type: application/json' -d '{}')"
check "GET /upi/logs/{id} order detail" 200 "$(code $BASE/upi/orders/$ORDER_ID -H "$AUTH")"

echo "== 9. Authorized notification feed =="
check "feed without a token -> 401" 401 "$(code -X POST $BASE/upi/feed/notifications \
  -H 'Content-Type: application/json' -d '{"utr":"UTR5550001112","amount":100.00}')"

code -X PUT $BASE/upi/settings -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"notification_feed_token":"feed-token-123","notification_feed_secret":"feed-secret-123"}' >/dev/null
check "feed with a valid token" 200 "$(code -X POST $BASE/upi/feed/notifications \
  -H 'X-SetuServe-Feed-Token: feed-token-123' -H 'Content-Type: application/json' \
  -d '{"utr":"UTR5550001112","amount":100.00,"description":"UPI CREDIT"}')"
check "feed event logged" "yes" "$(jqp "'yes' if d['data']['status'] else 'no'")"

echo "== 10. Refund =="
check "POST /upi/orders/{id}/refund" 200 "$(code -X POST $BASE/upi/orders/$ORDER_ID/refund -H "$AUTH" \
  -H 'Content-Type: application/json' -d '{"reason":"Duplicate customer payment"}')"
BAL4=$(curl -s $BASE/wallet -H "$PAUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["balance"])')
check "wallet reversed by the refund" "0.00" "$BAL4"
check "refunding again -> 422" 422 "$(code -X POST $BASE/upi/orders/$ORDER_ID/refund -H "$AUTH" \
  -H 'Content-Type: application/json' -d '{"reason":"Duplicate customer payment"}')"

echo "== 11. Order expiry =="
code -X POST $BASE/upi/orders -H "$PAUTH" -H 'Content-Type: application/json' \
  -d '{"purpose":"wallet_recharge","amount":1500}' >/dev/null
EXPIRED_TOKEN=$(jqp "d['data']['access_token']")
php "$(dirname "$0")/../artisan" tinker --execute="
\$o = \App\Models\PaymentOrder::where('access_token', '$EXPIRED_TOKEN')->first();
\$o->forceFill(['expires_at' => now()->subMinute()])->save();
app(\App\Services\UpiPaymentService::class)->expireStaleOrders();
" >/dev/null 2>&1
code $BASE/upi/checkout/$EXPIRED_TOKEN >/dev/null
check "expired order is marked expired" "expired" "$(jqp "d['data']['status']")"
check "checkout reports the expiry" "True" "$(jqp "d['data']['is_expired']")"
check "submitting a UTR on an expired order -> 422" 422 "$(code -X POST $BASE/upi/checkout/$EXPIRED_TOKEN/utr \
  -H 'Content-Type: application/json' -d '{"utr":"UTR7776665554"}')"

echo "== 12. Disabled collection =="
code -X PUT $BASE/upi/settings -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"is_enabled":false}' >/dev/null
check "orders are refused while collection is disabled -> 422" 422 "$(code -X POST $BASE/upi/orders -H "$PAUTH" \
  -H 'Content-Type: application/json' -d '{"purpose":"wallet_recharge","amount":1500}')"
code -X PUT $BASE/upi/settings -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"is_enabled":true}' >/dev/null

rm -rf "$WORK"

echo
echo "PASS: $PASS   FAIL: $FAIL"
if [ ${#FAILURES[@]} -gt 0 ] 2>/dev/null; then printf "Failures:\n - %s\n" "${FAILURES[@]+"${FAILURES[@]}"}"; fi
exit $([ $FAIL -eq 0 ] && echo 0 || echo 1)
