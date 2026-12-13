#!/usr/bin/env bash
# Field Agent / Partner Onboarding acceptance tests.
#
# Covers the complete business workflow:
#   login -> register centre -> pay the Rs 2,000 application fee ->
#   verified payment -> admin review -> approval -> Partner ID ->
#   automatic Rs 2,000 credit to the PARTNER Main Wallet ->
#   partner transaction history -> separate field agent incentive ->
#   rejection / refund -> duplicate payment and duplicate credit prevention
#   -> RBAC enforcement.
set -u

if [ "${RESET_DB:-1}" = "1" ]; then
  cd "$(dirname "$0")/.."
  php artisan migrate:fresh --seed --force >/dev/null 2>&1 || { echo "database reset failed"; exit 1; }
  cd - >/dev/null
fi

BASE="http://127.0.0.1:8000/api/v1"
PASS=0; FAIL=0
declare -a FAILURES=()

check() {
  if [ "$2" == "$3" ]; then PASS=$((PASS+1)); printf "  ok   %-58s %s\n" "$1" "$3";
  else FAIL=$((FAIL+1)); FAILURES+=("$1 (expected $2, got $3)"); printf "  FAIL %-58s expected=%s got=%s\n" "$1" "$2" "$3"; fi
}
code() { curl -s -o /tmp/ob.json -w "%{http_code}" "$@"; }
jqp() { python3 -c "import json;d=json.load(open('/tmp/ob.json'));print($1)" 2>/dev/null || echo ""; }

login() {
  curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' \
    -d "{\"email\":\"$1\",\"password\":\"SetuServe@2026\"}" \
    | python3 -c 'import sys,json;print(json.load(sys.stdin).get("token",""))' 2>/dev/null
}

ADMIN=$(login admin@setuserve.in)
AGENT=$(login agent@setuserve.in)
PARTNER=$(login partner@setuserve.in)
STAFF=$(login staff@setuserve.in)

echo "== Setup: gateway configuration and reference data =="
check "configure test gateway" 200 "$(code -X PUT $BASE/settings/payment -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' \
  -d '{"settings":{"razorpay_key_id":"rzp_test_setuserve","razorpay_key_secret":"setuserve_test_secret_key"}}')"

CATEGORY_ID=$(curl -s $BASE/field-agent/centre-categories -H "Authorization: Bearer $AGENT" | python3 -c 'import sys,json;d=json.load(sys.stdin);items=d["data"] if isinstance(d,dict) and "data" in d else d;print(items[0]["id"] if items else "")')
check "centre categories are seeded" 1 "$([ -n "$CATEGORY_ID" ] && echo 1 || echo 0)"

echo "== 1. Field agent panel access =="
check "field agent dashboard" 200 "$(code $BASE/field-agent/dashboard -H "Authorization: Bearer $AGENT")"
check "field agent profile" 200 "$(code $BASE/field-agent/profile -H "Authorization: Bearer $AGENT")"
check "unauthenticated dashboard is rejected" 401 "$(code $BASE/field-agent/dashboard)"
check "partner cannot open the field agent panel" 403 "$(code $BASE/field-agent/dashboard -H "Authorization: Bearer $PARTNER")"

echo "== 2. Onboard a new centre =="
check "create centre registration" 201 "$(code -X POST $BASE/field-agent/registrations -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d "{\"centre_name\":\"Shree Digital Seva Kendra\",\"owner_name\":\"Ramesh Kumar\",\"owner_mobile\":\"9876543210\",\"email\":\"ramesh@example.in\",\"state\":\"Maharashtra\",\"district\":\"Nagpur\",\"subdivision\":\"Nagpur East\",\"village_town\":\"Nagpur\",\"address\":\"12 Main Road\",\"pincode\":\"440001\",\"centre_category_id\":$CATEGORY_ID,\"business_type\":\"RETAIL_CENTRE\",\"pan_number\":\"ABCDE1234F\",\"aadhaar_last4\":\"4321\",\"bank_name\":\"State Bank\",\"bank_account_number\":\"00123456789\",\"bank_account_name\":\"Ramesh Kumar\",\"bank_ifsc\":\"SBIN0001234\",\"latitude\":21.1458,\"longitude\":79.0882,\"location_consent_given\":true}")"
REG_ID=$(jqp "d['data']['id']")
REG_CODE=$(jqp "d['data']['registration_id']")
check "registration id follows CTR-<STATE>-000001" "CTR-MH-000001" "$REG_CODE"
check "registration starts as a draft" "DRAFT" "$(jqp "d['data']['status']")"
check "application fee is 2000.00" "2000.00" "$(jqp "d['data']['application_fee']")"

echo "== 3. Submit and open the payment order =="
check "submit registration" 200 "$(code -X POST $BASE/field-agent/registrations/$REG_ID/submit -H "Authorization: Bearer $AGENT")"
check "registration is PAYMENT_PENDING" "PAYMENT_PENDING" "$(jqp "d['data']['registration']['status']")"
check "payment amount is 2000.00" "2000.00" "$(jqp "d['data']['payment']['amount']")"
GATEWAY_ORDER=$(jqp "d['data']['payment']['gateway_order_id']")
ORDER_NO=$(jqp "d['data']['payment']['order_no']")
echo "  ..  order=$GATEWAY_ORDER"

echo "== 4. Payment must be verified server side =="
SIG=$(python3 -c "import hmac,hashlib;print(hmac.new(b'setuserve_test_secret_key', b'$GATEWAY_ORDER|pay_onb_001', hashlib.sha256).hexdigest())")
check "tampered signature is rejected" 422 "$(code -X POST $BASE/field-agent/registrations/$REG_ID/payment/verify -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d "{\"razorpay_order_id\":\"$GATEWAY_ORDER\",\"razorpay_payment_id\":\"pay_onb_001\",\"razorpay_signature\":\"deadbeef\"}")"
curl -s -o /tmp/ob.json $BASE/field-agent/registrations/$REG_ID -H "Authorization: Bearer $AGENT"
check "payment status is still PENDING" "PENDING" "$(jqp "d['data']['payment_status']")"

check "valid signature is accepted" 200 "$(code -X POST $BASE/field-agent/registrations/$REG_ID/payment/verify -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d "{\"razorpay_order_id\":\"$GATEWAY_ORDER\",\"razorpay_payment_id\":\"pay_onb_001\",\"razorpay_signature\":\"$SIG\"}")"
check "payment status is SUCCESS" "SUCCESS" "$(jqp "d['data']['payment_status']")"
check "registration moved to UNDER_REVIEW" "UNDER_REVIEW" "$(jqp "d['data']['status']")"
check "payment reference recorded" "pay_onb_001" "$(jqp "d['data']['payment_reference']")"

echo "== 5. No wallet credit before approval =="
check "wallet credit is not eligible yet" "NOT_ELIGIBLE" "$(jqp "d['data']['wallet_credit_status']")"

echo "== 6. Admin review and approval =="
check "admin lists the applications" 200 "$(code $BASE/admin/onboarding/registrations -H "Authorization: Bearer $ADMIN")"
check "admin sees the application" "CTR-MH-000001" "$(jqp "[r['registration_id'] for r in d['data'] if r['id']==$REG_ID][0]")"
check "field agent cannot approve" 403 "$(code -X POST $BASE/admin/onboarding/registrations/$REG_ID/approve -H "Authorization: Bearer $AGENT")"
check "admin approves the application" 200 "$(code -X POST $BASE/admin/onboarding/registrations/$REG_ID/approve -H "Authorization: Bearer $ADMIN")"
check "registration is APPROVED" "APPROVED" "$(jqp "d['data']['registration']['status']")"
PARTNER_CODE=$(jqp "d['data']['registration']['partner_code']")
check "partner id was generated" 1 "$([ -n "$PARTNER_CODE" ] && echo 1 || echo 0)"
check "wallet credit is CREDITED" "CREDITED" "$(jqp "d['data']['registration']['wallet_credit_status']")"
check "wallet transaction type is the onboarding credit" "PARTNER_ONBOARDING_WALLET_CREDIT" "$(jqp "d['data']['registration']['wallet_transaction']['type']")"
check "credited amount is exactly 2000.00" "2000.00" "$(jqp "d['data']['registration']['wallet_transaction']['amount']")"
echo "  ..  partner_code=$PARTNER_CODE"

# The approved centre owner gets their own login account. Use it so the
# wallet assertions run against the account that actually received the fee.
OWNER_EMAIL=$(jqp "d['data']['partner_login']['email']")
OWNER_PASSWORD=$(jqp "d['data']['partner_login']['temporary_password']")
OWNER=$(curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' \
  -d "{\"email\":\"$OWNER_EMAIL\",\"password\":\"$OWNER_PASSWORD\"}" \
  | python3 -c 'import sys,json;print(json.load(sys.stdin).get("token",""))' 2>/dev/null)
check "the approved centre owner can log in" 1 "$([ -n "$OWNER" ] && echo 1 || echo 0)"

echo "== 7. The Rs 2,000 landed in the PARTNER Main Wallet =="
curl -s -o /tmp/ob.json $BASE/partner/onboarding/wallet -H "Authorization: Bearer $OWNER"
check "approved partner main wallet balance" "2000.00" "$(jqp "d['data']['balance']")"
check "partner sees the onboarding credit" "2000.00" "$(jqp "d['data']['onboarding_credit']['amount']")"
check "credit description is the approved wording" "100% Application Payment Credited to Partner Wallet" "$(jqp "d['data']['onboarding_credit']['description']")"

echo "== 8. The field agent received NONE of the Rs 2,000 =="
curl -s -o /tmp/ob.json $BASE/network/field-agents/1 -H "Authorization: Bearer $ADMIN"
check "field agent wallet balance is unchanged" "0.00" "$(jqp "d['data']['incentive_summary']['wallet_balance']")"
check "field agent incentive total is 0.00" "0.00" "$(jqp "d['data']['incentive_summary']['incentive_earned']")"

echo "== 9. Duplicate credit prevention =="
check "re-approving does not credit twice" 200 "$(code -X POST $BASE/admin/onboarding/registrations/$REG_ID/approve -H "Authorization: Bearer $ADMIN")"
curl -s -o /tmp/ob.json $BASE/partner/onboarding/wallet -H "Authorization: Bearer $OWNER"
check "partner balance is still exactly 2000.00" "2000.00" "$(jqp "d['data']['balance']")"
check "wallet credit retry is refused" 422 "$(code -X POST $BASE/admin/onboarding/wallet-credits/$REG_ID/retry -H "Authorization: Bearer $ADMIN")"
curl -s -o /tmp/ob.json $BASE/partner/onboarding/wallet -H "Authorization: Bearer $OWNER"
check "balance unchanged after the refused retry" "2000.00" "$(jqp "d['data']['balance']")"

echo "== 10. Duplicate payment callback is idempotent =="
check "replaying the callback is accepted" 200 "$(code -X POST $BASE/field-agent/registrations/$REG_ID/payment/verify -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d "{\"razorpay_order_id\":\"$GATEWAY_ORDER\",\"razorpay_payment_id\":\"pay_onb_001\",\"razorpay_signature\":\"$SIG\"}")"
curl -s -o /tmp/ob.json $BASE/partner/onboarding/wallet -H "Authorization: Bearer $OWNER"
check "balance unchanged after the replay" "2000.00" "$(jqp "d['data']['balance']")"

echo "== 11. Retry after a failed payment does not duplicate the application =="
check "second registration created" 201 "$(code -X POST $BASE/field-agent/registrations -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d '{"centre_name":"Ganesh Seva Kendra","owner_name":"Sunita Devi","owner_mobile":"9876500011","state":"Maharashtra","district":"Nagpur","centre_category_id":'"$CATEGORY_ID"'}')"
REG2_ID=$(jqp "d['data']['id']")
check "second registration id is sequential" "CTR-MH-000002" "$(jqp "d['data']['registration_id']")"
check "submit the second registration" 200 "$(code -X POST $BASE/field-agent/registrations/$REG2_ID/submit -H "Authorization: Bearer $AGENT")"
ORDER2=$(jqp "d['data']['payment']['gateway_order_id']")
check "report a failed payment" 200 "$(code -X POST $BASE/field-agent/registrations/$REG2_ID/payment/failed -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d '{"reason":"Insufficient funds"}')"
check "payment status is FAILED" "FAILED" "$(jqp "d['data']['payment_status']")"
check "retry the payment" 200 "$(code -X POST $BASE/field-agent/registrations/$REG2_ID/submit -H "Authorization: Bearer $AGENT")"
check "the retry reuses the same application" "$REG2_ID" "$(jqp "d['data']['registration']['id']")"
check "the retry reuses the same order" "$ORDER2" "$(jqp "d['data']['payment']['gateway_order_id']")"
COUNT=$(curl -s $BASE/admin/onboarding/registrations -H "Authorization: Bearer $ADMIN" | python3 -c 'import sys,json;print(json.load(sys.stdin)["meta"]["total"])')
check "no duplicate application was created" "2" "$COUNT"

echo "== 12. Rejection path: no wallet credit, refund recorded =="
SIG2=$(python3 -c "import hmac,hashlib;print(hmac.new(b'setuserve_test_secret_key', b'$ORDER2|pay_onb_002', hashlib.sha256).hexdigest())")
check "verify the second payment" 200 "$(code -X POST $BASE/field-agent/registrations/$REG2_ID/payment/verify -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d "{\"razorpay_order_id\":\"$ORDER2\",\"razorpay_payment_id\":\"pay_onb_002\",\"razorpay_signature\":\"$SIG2\"}")"
check "reject the application" 200 "$(code -X POST $BASE/admin/onboarding/registrations/$REG2_ID/reject -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"reason":"KYC documents could not be verified"}')"
check "registration is REJECTED" "REJECTED" "$(jqp "d['data']['registration']['status']")"
check "no wallet credit for a rejection" "NOT_ELIGIBLE" "$(jqp "d['data']['registration']['wallet_credit_status']")"
check "rejection reason recorded" "KYC documents could not be verified" "$(jqp "d['data']['registration']['rejection_reason']")"
check "partner requests a refund" 201 "$(code -X POST $BASE/admin/onboarding/refunds/$REG2_ID -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"amount":2000,"reason":"Rejected application refund"}')"
check "refund is recorded as refunded" "refunded" "$(jqp "d['data']['status']")"
check "refund amount is 2000.00" "2000.00" "$(jqp "d['data']['amount']")"

echo "== 13. Field agent incentive is separate from the Rs 2,000 =="
check "incentive was raised for the approved centre" 200 "$(code $BASE/admin/onboarding/incentives -H "Authorization: Bearer $ADMIN")"
INC_AMOUNT=$(jqp "d['data'][0]['amount']")
INC_STATUS=$(jqp "d['data'][0]['approval_status']")
INC_TYPE=$(jqp "d['data'][0]['incentive_type']")
check "incentive type is the onboarding bonus" "ONBOARDING_BONUS" "$INC_TYPE"
check "incentive amount is 250.00" "250.00" "$INC_AMOUNT"
check "incentive stays pending until approved" "pending" "$INC_STATUS"
INC_ID=$(jqp "d['data'][0]['id']")
check "approve the incentive" 200 "$(code -X POST $BASE/admin/onboarding/incentives/$INC_ID/approve -H "Authorization: Bearer $ADMIN")"
check "incentive is now approved" "approved" "$(jqp "d['data']['approval_status']")"

echo "== 14. Wallet credit monitoring =="
check "wallet credit report" 200 "$(code $BASE/admin/onboarding/wallet-credits -H "Authorization: Bearer $ADMIN")"
check "one credited application" "1" "$(jqp "d['summary']['credited_count']")"
check "credited amount total is 2000.00" "2,000.00" "$(jqp "d['summary']['total_credited_amount']")"
check "payment metrics" 200 "$(code $BASE/admin/onboarding/payments/metrics -H "Authorization: Bearer $ADMIN")"
check "total payments received is 4000.00" "4,000.00" "$(jqp "d['data']['metrics']['total_payments_received']")"
check "approved applications is 1" "1" "$(jqp "d['data']['metrics']['approved_applications']")"
check "rejected applications is 1" "1" "$(jqp "d['data']['metrics']['rejected_applications']")"
check "total partner wallet credits is 2000.00" "2,000.00" "$(jqp "d['data']['metrics']['total_partner_wallet_credits']")"

echo "== 15. RBAC enforcement =="
check "field agent cannot list all applications" 403 "$(code $BASE/admin/onboarding/registrations -H "Authorization: Bearer $AGENT")"
check "field agent cannot view wallet credits" 403 "$(code $BASE/admin/onboarding/wallet-credits -H "Authorization: Bearer $AGENT")"
check "field agent cannot process a refund" 403 "$(code -X POST $BASE/admin/onboarding/refunds/$REG2_ID -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d '{"amount":2000,"reason":"x"}')"

echo "== 16. Row level scoping: a field agent only sees their own centres =="
check "field agent lists own registrations" 200 "$(code $BASE/field-agent/registrations -H "Authorization: Bearer $AGENT")"
check "field agent sees both registrations" "2" "$(jqp "d['meta']['total']")"

echo "== 17. Visits, check-ins, follow-ups and leads =="
check "check in" 201 "$(code -X POST $BASE/field-agent/checkins -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d '{"latitude":21.1458,"longitude":79.0882,"consent_given":true}')"
check "a second check-in is refused" 422 "$(code -X POST $BASE/field-agent/checkins -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d '{"latitude":21.1458,"longitude":79.0882,"consent_given":true}')"
check "check out" 200 "$(code -X POST $BASE/field-agent/checkins/checkout -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d '{"latitude":21.1500,"longitude":79.0900,"consent_given":true}')"
check "record a visit report" 201 "$(code -X POST $BASE/field-agent/visits -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d '{"centre_name":"Shree Digital Seva Kendra","contact_person":"Ramesh Kumar","mobile":"9876543210","visit_purpose":"KYC document collection","visit_result":"Successful","discussion_notes":"Collected the cancelled cheque","next_follow_up_date":"2026-12-20","consent_given":true,"latitude":21.1458,"longitude":79.0882}')"
check "list visits" 200 "$(code $BASE/field-agent/visits -H "Authorization: Bearer $AGENT")"
check "visit count" "1" "$(jqp "d['meta']['total']")"
check "create a follow-up" 201 "$(code -X POST $BASE/field-agent/followups -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d "{\"centre_registration_id\":$REG_ID,\"centre_name\":\"Shree Digital Seva Kendra\",\"contact_person\":\"Ramesh Kumar\",\"mobile\":\"9876543210\",\"purpose\":\"Collect the shop photograph\",\"follow_up_date\":\"2026-12-20\",\"priority\":\"high\"}")"
FOLLOW_ID=$(jqp "d['data']['id']")
check "list follow-ups" 200 "$(code $BASE/field-agent/followups -H "Authorization: Bearer $AGENT")"
check "follow-up count" "1" "$(jqp "d['meta']['total']")"
check "complete the follow-up" 200 "$(code -X POST $BASE/field-agent/followups/$FOLLOW_ID/complete -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d '{"notes":"Photograph received"}')"
check "create a lead" 201 "$(code -X POST $BASE/field-agent/leads -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d '{"customer_name":"Anita Sharma","mobile":"9812345670","service_category":"Personal Loan","service_name":"Personal Loan Application","centre_registration_id":'"$REG_ID"'}')"
check "list leads" 200 "$(code $BASE/field-agent/leads -H "Authorization: Bearer $AGENT")"
check "lead count" "1" "$(jqp "d['meta']['total']")"
check "performance report" 200 "$(code $BASE/field-agent/performance -H "Authorization: Bearer $AGENT")"
check "approved centres in the performance sheet" "1" "$(jqp "d['data']['metrics']['total_approved_centres']")"
check "incentives earned in the performance sheet" "250.00" "$(jqp "d['data']['metrics']['incentives_earned']")"

echo "== 18. Field agent management =="
check "admin lists field agents" 200 "$(code $BASE/admin/onboarding/agents -H "Authorization: Bearer $ADMIN")"
check "create a field agent" 201 "$(code -X POST $BASE/admin/onboarding/agents -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"name":"Amit Kumar","email":"amit.agent@setuserve.in","mobile":"9123456789","password":"SetuServe@2026","state":"Maharashtra","district":"Pune","joining_date":"2026-12-01"}')"
NEW_AGENT_CODE=$(jqp "d['data']['agent_code']")
check "field agent id generated" 1 "$([ -n "$NEW_AGENT_CODE" ] && echo 1 || echo 0)"
NEW_AGENT_ID=$(jqp "d['data']['id']")
check "suspend the field agent" 200 "$(code -X POST $BASE/admin/onboarding/agents/$NEW_AGENT_ID/status -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"status":"suspended"}')"
check "status is suspended" "suspended" "$(jqp "d['data']['status']")"

echo "== 19. Centre categories =="
check "create a category" 201 "$(code -X POST $BASE/admin/onboarding/centre-categories -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"name":"DSA Centre","description":"Digital Seva Agent"}')"
CAT_ID=$(jqp "d['data']['id']")
check "update the category" 200 "$(code -X PATCH $BASE/admin/onboarding/centre-categories/$CAT_ID -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"description":"Digital Seva Agent (updated)"}')"
check "delete an unused category" 200 "$(code -X DELETE $BASE/admin/onboarding/centre-categories/$CAT_ID -H "Authorization: Bearer $ADMIN")"

echo
echo "=================================================="
echo " PASS: $PASS   FAIL: $FAIL"
if [ "$FAIL" -gt 0 ]; then
  echo " Failures:"
  for f in "${FAILURES[@]}"; do echo "  - $f"; done
  exit 1
fi
echo "=================================================="
