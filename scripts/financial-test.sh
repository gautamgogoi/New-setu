#!/usr/bin/env bash
# Financial acceptance tests for the SetuServe API.
# Exercises: recharge credit, idempotent callbacks, service-charge deduction,
# commission calculation on verified disbursements, duplicate prevention,
# reversal, payout processing and ledger reconciliation.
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

check() {
  if [ "$2" == "$3" ]; then PASS=$((PASS+1)); printf "  ok   %-56s %s\n" "$1" "$3";
  else FAIL=$((FAIL+1)); FAILURES+=("$1 (expected $2, got $3)"); printf "  FAIL %-56s expected=%s got=%s\n" "$1" "$2" "$3"; fi
}
code() { curl -s -o /tmp/fbody.json -w "%{http_code}" "$@"; }
jqp() { python3 -c "import json;d=json.load(open('/tmp/fbody.json'));print($1)" 2>/dev/null || echo ""; }

ADMIN=$(curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' -d '{"email":"admin@setuserve.in","password":"SetuServe@2026"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
PARTNER=$(curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' -d '{"email":"partner@setuserve.in","password":"SetuServe@2026"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
AUTH="Authorization: Bearer $ADMIN"; PAUTH="Authorization: Bearer $PARTNER"

# Look up real service ids by slug so the test does not depend on seed ordering.
SERVICE_IDS=$(curl -s $BASE/services -H "$AUTH")
LOAN_SERVICE_ID=$(echo "$SERVICE_IDS" | python3 -c "
import sys,json
d=json.load(sys.stdin)
items=d['data'] if isinstance(d,dict) and 'data' in d else d
for s in items:
    if s.get('slug')=='personal-loan': print(s['id']); break
")
LOAN_CHARGE=$(echo "$SERVICE_IDS" | python3 -c "
import sys,json
d=json.load(sys.stdin)
items=d['data'] if isinstance(d,dict) and 'data' in d else d
for s in items:
    if s.get('slug')=='personal-loan': print(s['partner_service_charge']); break
")
echo "  ..  personal-loan service_id=$LOAN_SERVICE_ID partner_charge=$LOAN_CHARGE"

echo "== Setup: configure a test payment gateway through the admin settings API =="
curl -s -o /dev/null -X PUT $BASE/settings/payment -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"settings":{"razorpay_key_id":"rzp_test_setuserve","razorpay_key_secret":"setuserve_test_secret_key"}}'
check "settings/payment updated" 200 "$(code $BASE/settings/payment -H "$AUTH")"

echo "== 1. Wallet recharge via verified payment =="
check "create recharge order" 200 "$(code -X POST $BASE/wallet/recharge -H "$PAUTH" -H 'Content-Type: application/json' -d '{"amount":5000}')"
ORDER_ID=$(jqp "d['payment_order']['gateway_order_id']")
ORDER_NO=$(jqp "d['payment_order']['order_no']")
BAL_BEFORE=$(curl -s $BASE/wallet -H "$PAUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["balance"])')
echo "  ..  order=$ORDER_ID balance_before=$BAL_BEFORE"

# Real HMAC signature over order_id|payment_id using the configured secret.
SIG=$(python3 -c "import hmac,hashlib;print(hmac.new(b'setuserve_test_secret_key', b'$ORDER_ID|pay_test_12345', hashlib.sha256).hexdigest())")
check "verify payment with a valid signature" 200 "$(code -X POST $BASE/wallet/recharge/verify -H "$PAUTH" -H 'Content-Type: application/json' -d "{\"razorpay_order_id\":\"$ORDER_ID\",\"razorpay_payment_id\":\"pay_test_12345\",\"razorpay_signature\":\"$SIG\"}")"
BAL_AFTER=$(curl -s $BASE/wallet -H "$PAUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["balance"])')
check "wallet credited by exactly 5000" "5000.00" "$BAL_AFTER"

echo "== 2. Duplicate payment callback is idempotent =="
check "replay the same callback" 200 "$(code -X POST $BASE/wallet/recharge/verify -H "$PAUTH" -H 'Content-Type: application/json' -d "{\"razorpay_order_id\":\"$ORDER_ID\",\"razorpay_payment_id\":\"pay_test_12345\",\"razorpay_signature\":\"$SIG\"}")"
ALREADY=$(jqp "d.get('already_processed')")
check "duplicate callback flagged as already processed" "True" "$ALREADY"
BAL_AFTER2=$(curl -s $BASE/wallet -H "$PAUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["balance"])')
check "balance unchanged after duplicate callback" "$BAL_AFTER" "$BAL_AFTER2"

echo "== 3. Invalid signature is rejected =="
check "verify with a tampered signature" 422 "$(code -X POST $BASE/wallet/recharge/verify -H "$PAUTH" -H 'Content-Type: application/json' -d "{\"razorpay_order_id\":\"$ORDER_ID\",\"razorpay_payment_id\":\"pay_test_99999\",\"razorpay_signature\":\"deadbeef\"}")"
BAL_AFTER3=$(curl -s $BASE/wallet -H "$PAUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["balance"])')
check "balance unchanged after a rejected signature" "$BAL_AFTER" "$BAL_AFTER3"

echo "== 4. Service charge deduction on application submission =="
# Personal Loan partner charge is 500.
check "submit application with consent" 201 "$(code -X POST $BASE/applications -H "$PAUTH" -H 'Content-Type: application/json' -d "{\"customer\":{\"name\":\"Asha Verma\",\"mobile\":\"9812345670\",\"state\":\"Maharashtra\",\"district\":\"Nagpur\"},\"service_id\":$LOAN_SERVICE_ID,\"responses\":{\"applicant_name\":\"Asha Verma\",\"mobile\":\"9812345670\",\"pan_number\":\"ABCDE1234F\"},\"consent\":true,\"communication_target\":\"customer\",\"communication_confirmed\":true}")"
APP_CODE=$(jqp "d['application']['application_code']")
APP_ID=$(jqp "d['application']['id']")
echo "  ..  application=$APP_CODE"
BAL_APP=$(curl -s $BASE/wallet -H "$PAUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["balance"])')
EXPECT_BAL=$(python3 -c "from decimal import Decimal;print(Decimal('5000')-Decimal('$LOAN_CHARGE'))")
check "service charge of $LOAN_CHARGE deducted" "$EXPECT_BAL" "$BAL_APP"

echo "== 5. Insufficient balance blocks submission =="
# Drain the wallet down below one service charge by submitting repeat cases.
for i in $(seq 1 12); do
  curl -s -o /dev/null -X POST $BASE/applications -H "$PAUTH" -H 'Content-Type: application/json' \
    -d "{\"customer\":{\"name\":\"Drain $i\",\"mobile\":\"98222222$(printf '%03d' $i)\"},\"service_id\":$LOAN_SERVICE_ID,\"consent\":true,\"communication_target\":\"customer\",\"communication_confirmed\":true}"
done
BAL_DRAIN=$(curl -s $BASE/wallet -H "$PAUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["balance"])')
check "wallet drained below one service charge" "yes" "$(python3 -c "from decimal import Decimal;print('yes' if Decimal('$BAL_DRAIN') < Decimal('$LOAN_CHARGE') else 'no ($BAL_DRAIN)')")"
check "submit while the balance is too low -> 422" 422 "$(code -X POST $BASE/applications -H "$PAUTH" -H 'Content-Type: application/json' -d "{\"customer\":{\"name\":\"Blocked Test\",\"mobile\":\"9812345671\"},\"service_id\":$LOAN_SERVICE_ID,\"consent\":true,\"communication_target\":\"customer\",\"communication_confirmed\":true}")"

echo "== 6. Loan commission on a VERIFIED actual disbursement =="
check "record disbursement" 201 "$(code -X POST $BASE/applications/$APP_ID/disbursement -H "$AUTH" -H 'Content-Type: application/json' -d '{"actual_disbursed_amount":500000,"disbursement_date":"2026-12-01","bank_lender":"Demo Bank","transaction_reference":"TXN_RA_001"}')"
DISB_ID=$(jqp "d['disbursement']['id']")
check "commission not generated before verification" 200 "$(code $BASE/commission -H "$AUTH")"
PRE_CMN=$(jqp "sum(1 for r in d['data'] if r['application_id']==$APP_ID)")
check "0 commission rows before disbursement verification" "0" "$PRE_CMN"

check "verify disbursement" 200 "$(code -X POST $BASE/applications/$APP_ID/disbursement/$DISB_ID/verify -H "$AUTH")"
CMN_COUNT=$(jqp "d['commission_count']")
echo "  ..  commission rows created=$CMN_COUNT"
check "verify disbursement again -> 422 (no duplicate)" 422 "$(code -X POST $BASE/applications/$APP_ID/disbursement/$DISB_ID/verify -H "$AUTH")"
code $BASE/commission -H "$AUTH" >/dev/null
POST_CMN=$(jqp "sum(1 for r in d['data'] if r['application_id']==$APP_ID)")
check "still the same number of commission rows" "$CMN_COUNT" "$POST_CMN"

code $BASE/commission -H "$AUTH" >/dev/null
CMN_AMT=$(jqp "round(sum(float(r['amount']) for r in d['data'] if r['application_id']==$APP_ID),2)")
# 500000 x 2% = 10000, split 70/20/10 across partner/agent/distributor.
check "commission total = 2% of 500000 = 10000" "10000.0" "$CMN_AMT"
CMN_ID=$(jqp "[r['id'] for r in d['data'] if r['application_id']==$APP_ID and r['beneficiary_type']=='partner'][0]")

echo "== 7. Partial and multiple disbursements =="
check "record a partial disbursement" 201 "$(code -X POST $BASE/applications/$APP_ID/disbursement -H "$AUTH" -H 'Content-Type: application/json' -d '{"actual_disbursed_amount":100000,"disbursement_date":"2026-12-03","bank_lender":"Demo Bank","transaction_reference":"TXN_RA_002"}')"
DISB2=$(jqp "d['disbursement']['id']")
check "verify the partial disbursement" 200 "$(code -X POST $BASE/applications/$APP_ID/disbursement/$DISB2/verify -H "$AUTH")"
code $BASE/commission -H "$AUTH" >/dev/null
CMN_AMT2=$(jqp "round(sum(float(r['amount']) for r in d['data'] if r['application_id']==$APP_ID),2)")
check "commission total now 2% of 600000 = 12000" "12000.0" "$CMN_AMT2"

echo "== 8. Commission approval credits the commission wallet =="
COMM_BAL_BEFORE=$(curl -s $BASE/wallet -H "$PAUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["commission_wallet"]["balance"])')
# One commission row per verified disbursement per beneficiary:
#   500000 disbursement -> 10000 total -> partner 70% = 7000
#   100000 disbursement ->  2000 total -> partner 70% = 1400
code $BASE/commission -H "$AUTH" >/dev/null
PARTNER_IDS=$(jqp "' '.join(str(r['id']) for r in d['data'] if r['application_id']==$APP_ID and r['beneficiary_type']=='partner')")
PARTNER_AMT=$(jqp "[r['amount'] for r in d['data'] if r['application_id']==$APP_ID and r['beneficiary_type']=='partner']")
PARTNER_TOTAL=$(python3 -c "import ast,sys;from decimal import Decimal;print(sum(Decimal(str(a)) for a in ast.literal_eval(sys.argv[1])))" "$PARTNER_AMT")

FIRST_ID=$(echo $PARTNER_IDS | cut -d" " -f1)
FIRST_AMT=$(python3 -c "import ast,sys;print(ast.literal_eval(sys.argv[1])[0])" "$PARTNER_AMT")
echo "  ..  partner rows ids=$PARTNER_IDS amounts=$PARTNER_AMT total=$PARTNER_TOTAL"
for CID in $PARTNER_IDS; do
  check "approve partner commission $CID" 200 "$(code -X POST $BASE/commission/$CID/approve -H "$AUTH" -H "Content-Type: application/json" -d "{}")"
done
COMM_BAL_AFTER=$(curl -s $BASE/wallet -H "$PAUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["commission_wallet"]["balance"])')
# Partner share = 70% of 12000 = 8400.
check "commission wallet credited 8400" "8400.00" "$COMM_BAL_AFTER"
check "approve the same commission again -> 422" 422 "$(code -X POST $BASE/commission/$FIRST_ID/approve -H "$AUTH" -H "Content-Type: application/json" -d "{}")"

echo "== 9. Commission reversal keeps the original ledger row =="
check "reverse 1000 of the commission" 200 "$(code -X POST $BASE/commission/$FIRST_ID/reverse -H "$AUTH" -H "Content-Type: application/json" -d '{"amount":1000,"reason":"Test reversal"}')"
COMM_BAL_REV=$(curl -s $BASE/wallet -H "$PAUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["commission_wallet"]["balance"])')
check "commission wallet reduced to 7400" "7400.00" "$COMM_BAL_REV"
code $BASE/commission -H "$AUTH" >/dev/null
ORIG_AMT=$(jqp "[r['amount'] for r in d['data'] if r['id']==$FIRST_ID][0]")
check "original commission amount unchanged ($FIRST_AMT)" "$FIRST_AMT" "$ORIG_AMT"
REV_STATUS=$(jqp "[r['status'] for r in d['data'] if r['id']==$FIRST_ID][0]")
check "commission status is REVERSED" "REVERSED" "$REV_STATUS"

echo "== 10. Payout request and approval =="
check "request a payout of 5000" 201 "$(code -X POST $BASE/wallet/payouts -H "$PAUTH" -H "Content-Type: application/json" -d '{"amount":5000}')"
PAYOUT_ID=$(jqp "d['payout']['id']")
check "request a payout above the balance -> 422" 422 "$(code -X POST $BASE/wallet/payouts -H "$PAUTH" -H "Content-Type: application/json" -d '{"amount":999999}')"
check "approve the payout" 200 "$(code -X POST $BASE/commission/payouts/$PAYOUT_ID/approve -H "$AUTH" -H "Content-Type: application/json" -d '{"payment_reference":"NEFT_12345"}')"
COMM_BAL_PAYOUT=$(curl -s $BASE/wallet -H "$PAUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["commission_wallet"]["balance"])')
check "commission wallet reduced to 2400" "2400.00" "$COMM_BAL_PAYOUT"
check "approve the payout again -> 422" 422 "$(code -X POST $BASE/commission/payouts/$PAYOUT_ID/approve -H "$AUTH" -H "Content-Type: application/json" -d "{}")"

echo "== 11. Ledger reconciliation =="
code $BASE/reports/service-charges -H "$AUTH" >/dev/null
CHARGES_TOTAL=$(jqp "d.get('totals',{}).get('service_charge','?')")
echo "  ..  reported service charges = $CHARGES_TOTAL"
code $BASE/wallet/transactions -H "$PAUTH" >/dev/null
DEBITS=$(jqp "'%.2f' % sum(float(r['amount']) for r in d['data'] if r['direction']=='debit')")
# The wallet held 5000, so exactly 10 service charges of 500 could be paid.
EXPECT_DEBITS=$(python3 -c "from decimal import Decimal;c=Decimal('$LOAN_CHARGE');print((Decimal('5000')//c)*c)")
check "partner ledger debits equal 10 x $LOAN_CHARGE" "$EXPECT_DEBITS" "$DEBITS"
check "partner wallet summary readable" 200 "$(code $BASE/wallet -H "$PAUTH")"

echo "== 12. Public tracking with the correct mobile =="
check "track with the correct mobile" 200 "$(code -X POST $BASE/public/track -H 'Content-Type: application/json' -d "{\"application_code\":\"$APP_CODE\",\"mobile\":\"9812345670\"}")"
check "tracking hides the PAN field" 0 "$(jqp "sum(1 for k in json.dumps(d).lower().split() if 'pan_number' in k)")"
TRACK_STATUS=$(jqp "d['tracking']['status']")
echo "  ..  tracked status = $TRACK_STATUS"

echo
echo "PASS: $PASS   FAIL: $FAIL"
if [ ${#FAILURES[@]} -gt 0 ] 2>/dev/null; then printf "Failures:\n - %s\n" "${FAILURES[@]+"${FAILURES[@]}"}"; fi
exit $([ $FAIL -eq 0 ] && echo 0 || echo 1)
