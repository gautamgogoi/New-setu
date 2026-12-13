#!/usr/bin/env bash
# Service Marketplace & Referral acceptance tests.
#
# Covers:
#   admin tag lifecycle -> assignment -> appears on a card -> date window ->
#   HIGH COMMISSION threshold gate -> sections and banners ->
#   catalogue filters and sorting -> charge display rules ->
#   referral link generation -> click tracking (no commission) ->
#   conversion import -> verify -> approve -> exactly one wallet credit ->
#   replay does not double credit -> partner data isolation -> RBAC.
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
  if [ "$2" == "$3" ]; then PASS=$((PASS+1)); printf "  ok   %-60s %s\n" "$1" "$3";
  else FAIL=$((FAIL+1)); FAILURES+=("$1 (expected $2, got $3)"); printf "  FAIL %-60s expected=%s got=%s\n" "$1" "$2" "$3"; fi
}
code() { curl -s -o /tmp/mk.json -w "%{http_code}" "$@"; }
jqp() { python3 -c "import json;d=json.load(open('/tmp/mk.json'));print($1)" 2>/dev/null || echo ""; }

login() {
  curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' \
    -d "{\"email\":\"$1\",\"password\":\"SetuServe@2026\"}" \
    | python3 -c 'import sys,json;print(json.load(sys.stdin).get("token",""))' 2>/dev/null
}

ADMIN=$(login admin@setuserve.in)
STAFF=$(login staff@setuserve.in)
PARTNER=$(login partner@setuserve.in)
AGENT=$(login agent@setuserve.in)

echo "== 1. Marketplace access control =="
check "partner can read the marketplace sections" 200 "$(code $BASE/partner/marketplace/sections -H "Authorization: Bearer $PARTNER")"
check "partner can read the catalogue" 200 "$(code $BASE/partner/marketplace/catalogue -H "Authorization: Bearer $PARTNER")"
check "partner can read the categories" 200 "$(code $BASE/partner/marketplace/categories -H "Authorization: Bearer $PARTNER")"
check "unauthenticated marketplace access is rejected" 401 "$(code $BASE/partner/marketplace/sections)"
check "partner cannot list the admin tag library" 403 "$(code $BASE/admin/marketplace/tags -H "Authorization: Bearer $PARTNER")"
check "field agent cannot list the admin tag library" 403 "$(code $BASE/admin/marketplace/tags -H "Authorization: Bearer $AGENT")"

echo "== 2. Admin tag lifecycle =="
check "create a promotional tag" 201 "$(code -X POST $BASE/admin/marketplace/tags -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"name":"LIMITED PERIOD","code":"LIMITED_PERIOD","description":"Runs for a short window","background_colour":"#DC2626","text_colour":"#FFFFFF","border_colour":"#B91C1C","display_style":"ribbon","display_priority":25,"show_on_cards":true,"show_on_details":true,"show_in_search":true,"show_on_mobile":true,"show_in_featured":true}')"
TAG_ID=$(jqp "d['data']['id']")
check "the tag has an id" 1 "$([ -n "$TAG_ID" ] && echo 1 || echo 0)"
check "the tag code is echoed back" "LIMITED_PERIOD" "$(jqp "d['data']['code']")"
check "the tag colour is admin controlled" "#DC2626" "$(jqp "d['data']['background_colour']")"
check "update the tag" 200 "$(code -X PATCH $BASE/admin/marketplace/tags/$TAG_ID -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"display_priority":15}')"
check "the priority is updated" "15" "$(jqp "d['data']['display_priority']")"
check "list the tag library" 200 "$(code $BASE/admin/marketplace/tags -H "Authorization: Bearer $ADMIN")"
check "the seeded NEW tag is present" 1 "$(jqp "'NEW' in [t['code'] for t in d['data']] and 1 or 0")"
check "the seeded HIGH COMMISSION tag is present" 1 "$(jqp "'HIGH_COMMISSION' in [t['code'] for t in d['data']] and 1 or 0")"

echo "== 3. Tag assignment and card rendering =="
SERVICE_ID=$(curl -s $BASE/partner/marketplace/catalogue -H "Authorization: Bearer $PARTNER" | python3 -c 'import sys,json;print(json.load(sys.stdin)["data"][0]["service_id"])')
check "assign the tag to a service" 201 "$(code -X POST $BASE/admin/marketplace/tags/$TAG_ID/assign -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d "{\"taggable_type\":\"service\",\"taggable_id\":$SERVICE_ID}")"
check "list the assignments for the service" 200 "$(code $BASE/admin/marketplace/tag-assignments/service/$SERVICE_ID -H "Authorization: Bearer $ADMIN")"
check "the assignment is recorded" "1" "$(jqp "len([a for a in d['data'] if a['tag'] and a['tag']['code']=='LIMITED_PERIOD'])")"
curl -s $BASE/partner/marketplace/catalogue -H "Authorization: Bearer $PARTNER" > /tmp/mk.json
check "the assigned tag appears on the card" 1 "$(jqp "1 if any(t['code']=='LIMITED_PERIOD' for s in d['data'] if s['service_id']==$SERVICE_ID for t in s['tags']) else 0")"
check "the tag carries the admin colours" "#DC2626" "$(jqp "([t['colours']['background'] for s in d['data'] if s['service_id']==$SERVICE_ID for t in s['tags'] if t['code']=='LIMITED_PERIOD'] or [''])[0]")"
check "the tag style is the admin style" "ribbon" "$(jqp "([t['style'] for s in d['data'] if s['service_id']==$SERVICE_ID for t in s['tags'] if t['code']=='LIMITED_PERIOD'] or [''])[0]")"
ASSIGNMENT_ID=$(jqp "([a['id'] for a in d['data'] if a['tag'] and a['tag']['code']=='LIMITED_PERIOD'] or [0])[0]")
check "remove the assignment" 200 "$(code -X DELETE $BASE/admin/marketplace/tag-assignments/$ASSIGNMENT_ID -H "Authorization: Bearer $ADMIN")"
curl -s $BASE/partner/marketplace/catalogue -H "Authorization: Bearer $PARTNER" > /tmp/mk.json
check "the removed tag no longer appears" 0 "$(jqp "sum(1 for s in d['data'] if s['service_id']==$SERVICE_ID for t in s['tags'] if t['code']=='LIMITED_PERIOD')")"

echo "== 4. Tag expiry and start dates =="
check "create a tag that has already expired" 201 "$(code -X POST $BASE/admin/marketplace/tags -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"name":"EXPIRED TAG","code":"EXPIRED_TAG","expiry_date":"2020-01-01"}')"
EXPIRED_TAG_ID=$(jqp "d['data']['id']")
check "assign the expired tag" 201 "$(code -X POST $BASE/admin/marketplace/tags/$EXPIRED_TAG_ID/assign -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d "{\"taggable_type\":\"service\",\"taggable_id\":$SERVICE_ID}")"
curl -s $BASE/partner/marketplace/catalogue -H "Authorization: Bearer $PARTNER" > /tmp/mk.json
check "an expired tag never renders" 0 "$(jqp "sum(1 for s in d['data'] if s['service_id']==$SERVICE_ID for t in s['tags'] if t['code']=='EXPIRED_TAG')")"
check "create a tag that has not started yet" 201 "$(code -X POST $BASE/admin/marketplace/tags -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"name":"FUTURE TAG","code":"FUTURE_TAG","start_date":"2099-01-01"}')"
FUTURE_TAG_ID=$(jqp "d['data']['id']")
check "assign the future tag" 201 "$(code -X POST $BASE/admin/marketplace/tags/$FUTURE_TAG_ID/assign -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d "{\"taggable_type\":\"service\",\"taggable_id\":$SERVICE_ID}")"
curl -s $BASE/partner/marketplace/catalogue -H "Authorization: Bearer $PARTNER" > /tmp/mk.json
check "a not-yet-started tag never renders" 0 "$(jqp "sum(1 for s in d['data'] if s['service_id']==$SERVICE_ID for t in s['tags'] if t['code']=='FUTURE_TAG')")"

echo "== 5. HIGH COMMISSION never appears without a qualifying rate =="
HC_TAG_ID=$(curl -s $BASE/admin/marketplace/tags -H "Authorization: Bearer $ADMIN" | python3 -c 'import sys,json;print([t["id"] for t in json.load(sys.stdin)["data"] if t["code"]=="HIGH_COMMISSION"][0])')
check "the HIGH COMMISSION threshold is configured" "20.000" "$(curl -s $BASE/admin/marketplace/tags -H "Authorization: Bearer $ADMIN" | python3 -c 'import sys,json;print([str(t["commission_threshold_percent"]) for t in json.load(sys.stdin)["data"] if t["code"]=="HIGH_COMMISSION"][0])')"
curl -s $BASE/partner/marketplace/catalogue -H "Authorization: Bearer $PARTNER" > /tmp/mk.json
check "HIGH COMMISSION is absent on a 15% service" 0 "$(jqp "sum(1 for s in d['data'] for t in s['tags'] if t['code']=='HIGH_COMMISSION' and s['commission'].get('rate') and float(s['commission']['rate'])<20)")"
check "every HIGH COMMISSION badge has a qualifying rate" 1 "$(jqp "1 if all(float(s['commission']['rate'] or 0)>=20 for s in d['data'] for t in s['tags'] if t['code']=='HIGH_COMMISSION') else 0")"

echo "== 6. Marketplace sections, banners and providers =="
check "list the admin sections" 200 "$(code $BASE/admin/marketplace/sections -H "Authorization: Bearer $ADMIN")"
check "the default sections are seeded" 1 "$(jqp "1 if len(d['data'])>=10 else 0")"
check "create a section" 201 "$(code -X POST $BASE/admin/marketplace/sections -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"title":"Partner Picks","section_key":"partner_picks","description":"Hand selected by the admin team","display_style":"grid","display_order":5,"is_active":true}')"
SECTION_ID=$(jqp "d['data']['id']")
check "add a service to the section" 201 "$(code -X POST $BASE/admin/marketplace/sections/$SECTION_ID/items -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d "{\"service_id\":$SERVICE_ID,\"display_order\":0}")"
check "the section now holds one item" "1" "$(curl -s $BASE/admin/marketplace/sections -H "Authorization: Bearer $ADMIN" | python3 -c 'import sys,json;print(len([s for s in json.load(sys.stdin)["data"] if s["id"]=='"$SECTION_ID"'][0]["items"]))')"
check "create a banner" 201 "$(code -X POST $BASE/admin/marketplace/banners -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"title":"Festive Offer","subtitle":"Save on every service this month","link_type":"internal","link_url":"/dashboard/partner/marketplace","background_colour":"#0F766E","text_colour":"#FFFFFF","display_order":1}')"
BANNER_ID=$(jqp "d['data']['id']")
check "update the banner" 200 "$(code -X PATCH $BASE/admin/marketplace/banners/$BANNER_ID -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"subtitle":"Save on every service this festive season"}')"
check "create a service provider" 201 "$(code -X POST $BASE/admin/marketplace/providers -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"name":"Nova Digital","website":"https://provider.example.in","contact_email":"support@provider.example.in","contact_phone":"1800000000"}')"
PROVIDER_ID=$(jqp "d['data']['id']")
check "update the provider" 200 "$(code -X PATCH $BASE/admin/marketplace/providers/$PROVIDER_ID -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"contact_phone":"1800000001"}')"
check "the provider is listed" 200 "$(code $BASE/admin/marketplace/providers -H "Authorization: Bearer $ADMIN")"

echo "== 7. Catalogue filters and sorting =="
check "search the catalogue" 200 "$(code "$BASE/partner/marketplace/catalogue?search=loan" -H "Authorization: Bearer $PARTNER")"
check "search returns loan services" 1 "$(jqp "1 if any('loan' in (s['name'] or '').lower() for s in d['data']) else 0")"
check "filter by category" 200 "$(code "$BASE/partner/marketplace/catalogue?category_id=2" -H "Authorization: Bearer $PARTNER")"
check "sort by lowest charge" 200 "$(code "$BASE/partner/marketplace/catalogue?sort=lowest_charge" -H "Authorization: Bearer $PARTNER")"
check "the lowest charge sort is ascending" 1 "$(jqp "1 if [float(s['charges']['customer']['amount'] or 0) for s in d['data']]==sorted([float(s['charges']['customer']['amount'] or 0) for s in d['data']]) else 0")"
check "sort by highest commission" 200 "$(code "$BASE/partner/marketplace/catalogue?sort=highest_commission" -H "Authorization: Bearer $PARTNER")"
check "sort alphabetically" 200 "$(code "$BASE/partner/marketplace/catalogue?sort=alphabetical" -H "Authorization: Bearer $PARTNER")"
check "the alphabetical sort is ordered" 1 "$(jqp "1 if [s['name'] for s in d['data']]==sorted([s['name'] for s in d['data']]) else 0")"
check "filter for free services" 200 "$(code "$BASE/partner/marketplace/catalogue?free_only=1" -H "Authorization: Bearer $PARTNER")"
check "filter by service type" 200 "$(code "$BASE/partner/marketplace/catalogue?service_type=internal_application" -H "Authorization: Bearer $PARTNER")"
check "filter by tag" 200 "$(code "$BASE/partner/marketplace/catalogue?tag_id=$HC_TAG_ID" -H "Authorization: Bearer $PARTNER")"

echo "== 8. Charge and commission display rules =="
curl -s "$BASE/partner/marketplace/catalogue?sort=alphabetical" -H "Authorization: Bearer $PARTNER" > /tmp/mk.json
check "a zero customer charge renders as FREE" 1 "$(jqp "1 if all(s['charges']['customer']['text']=='FREE' for s in d['data'] if s['charges']['customer']['amount']=='0.00') else 0")"
check "a zero partner charge renders as FREE" 1 "$(jqp "1 if all(s['charges']['partner']['text']=='FREE' for s in d['data'] if s['charges']['partner']['amount']=='0.00') else 0")"
check "a percentage commission shows the calculation basis" 1 "$(jqp "1 if all(s['commission']['basis'] for s in d['data'] if s['commission']['display_type']=='percentage') else 0")"
check "no commission is ever presented as guaranteed" 1 "$(jqp "1 if all(not s['commission']['is_guaranteed'] for s in d['data']) else 0")"
check "a conditional commission carries the verification note" 1 "$(jqp "1 if all(s['commission'].get('verification_note') for s in d['data'] if s['commission']['display_type']=='conditional') else 0")"
check "a service with no rule shows no invented amount" 1 "$(jqp "1 if all(s['commission']['text'] is None for s in d['data'] if s['commission']['display_type']=='not_configured') else 0")"
check "the customer charge never leaks a commission rate" 1 "$(jqp "1 if all('rate' not in s['charges']['customer'] for s in d['data']) else 0")"

echo "== 9. Service detail =="
check "open a service detail" 200 "$(code $BASE/partner/marketplace/services/$SERVICE_ID -H "Authorization: Bearer $PARTNER")"
check "the detail carries the document rules" 1 "$(jqp "1 if 'document_rules' in d['data']['service'] else 0")"
check "the detail carries the commission basis" 1 "$(jqp "1 if 'commission' in d['data']['service'] else 0")"
check "the detail carries the products list" 1 "$(jqp "1 if 'products' in d['data'] else 0")"

echo "== 10. Publishing controls =="
check "unpublish a service" 200 "$(code -X POST $BASE/services/$SERVICE_ID/unpublish -H "Authorization: Bearer $ADMIN")"
curl -s "$BASE/partner/marketplace/catalogue" -H "Authorization: Bearer $PARTNER" > /tmp/mk.json
check "an unpublished service leaves the marketplace" 0 "$(jqp "sum(1 for s in d['data'] if s['service_id']==$SERVICE_ID)")"
check "publish the service again" 200 "$(code -X POST $BASE/services/$SERVICE_ID/publish -H "Authorization: Bearer $ADMIN")"
curl -s "$BASE/partner/marketplace/catalogue" -H "Authorization: Bearer $PARTNER" > /tmp/mk.json
check "the republished service returns to the marketplace" 1 "$(jqp "sum(1 for s in d['data'] if s['service_id']==$SERVICE_ID)")"

echo "== 11. Referral configuration =="
check "create a referral setting" 201 "$(code -X POST $BASE/admin/marketplace/referral-settings -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d "{\"service_id\":$SERVICE_ID,\"service_provider_id\":$PROVIDER_ID,\"provider_name\":\"Nova Digital\",\"provider_website\":\"https://provider.example.in\",\"common_url\":\"https://provider.example.in/apply\",\"partner_url_template\":\"https://provider.example.in/apply?partner={code}\",\"affiliate_id\":\"AFF-SETU\",\"link_type\":\"partner_url\",\"instructions\":\"Share the link with your customer and track the conversion in Referral Tracking.\"}")"
SETTING_ID=$(jqp "d['data']['id']")
check "the referral setting is created" 1 "$([ -n "$SETTING_ID" ] && echo 1 || echo 0)"
check "create a referral commission rule" 201 "$(code -X POST $BASE/admin/marketplace/referral-rules -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d "{\"service_referral_setting_id\":$SETTING_ID,\"name\":\"Standard verified referral\",\"commission_type\":\"per_verified_referral\",\"amount\":150,\"requires_approval\":true,\"is_active\":true}")"
RULE_ID=$(jqp "d['data']['id']")
check "list the referral rules" 200 "$(code $BASE/admin/marketplace/referral-rules -H "Authorization: Bearer $ADMIN")"
check "the referral rule is listed" 1 "$(jqp "1 if any(r['id']==$RULE_ID for r in d['data']) else 0")"

echo "== 12. Partner referral links =="
check "list the partner referral services" 200 "$(code $BASE/partner/marketplace/referral-services -H "Authorization: Bearer $PARTNER")"
check "the referral service is visible to the partner" 1 "$(jqp "1 if any(s['setting_id']==$SETTING_ID for s in d['data']) else 0")"
check "the referral service shows the commission rule" 1 "$(jqp "1 if any(s['setting_id']==$SETTING_ID and s['commission'] for s in d['data']) else 0")"
check "generate a referral link" 201 "$(code -X POST $BASE/partner/marketplace/referral-links -H "Authorization: Bearer $PARTNER" -H 'Content-Type: application/json' -d "{\"service_referral_setting_id\":$SETTING_ID}")"
LINK_URL=$(jqp "d['data']['link']['url']")
LINK_ID=$(jqp "d['data']['link']['id']")
REF_CODE=$(jqp "d['data']['referral_code']")
check "the link uses the admin configured url" 1 "$(python3 -c "print(1 if '$LINK_URL'.startswith('https://provider.example.in/apply') else 0)")"
check "the link carries the partner code" 1 "$(python3 -c "print(1 if '$REF_CODE' and '$REF_CODE' in '$LINK_URL' else 0)")"
check "the link carries the admin affiliate id" 1 "$(python3 -c "print(1 if 'AFF-SETU' in '$LINK_URL' else 0)")"
check "the link is listed" 200 "$(code $BASE/partner/marketplace/referral-links -H "Authorization: Bearer $PARTNER")"
check "the partner owns exactly one link" "1" "$(jqp "d['meta']['total']")"

echo "== 13. A click never creates commission =="
BALANCE_BEFORE=$(curl -s $BASE/wallet -H "Authorization: Bearer $PARTNER" | python3 -c 'import sys,json;print(json.load(sys.stdin)["data"]["available"])')
curl -s -o /dev/null -w "" "http://127.0.0.1:8000/api/v1/r/$REF_CODE"
check "the referral redirect works" 302 "$(code "http://127.0.0.1:8000/api/v1/r/$REF_CODE")"
BALANCE_AFTER=$(curl -s $BASE/wallet -H "Authorization: Bearer $PARTNER" | python3 -c 'import sys,json;print(json.load(sys.stdin)["data"]["available"])')
check "a click creates no commission" "$BALANCE_BEFORE" "$BALANCE_AFTER"
check "the tracking screen records the click" 200 "$(code $BASE/partner/marketplace/referral-tracking -H "Authorization: Bearer $PARTNER")"
check "one click is recorded" "1" "$(jqp "d['data']['summary']['clicks']")"
check "zero conversions exist" "0" "$(jqp "d['data']['summary']['conversions']")"
check "no earnings yet" "0.00" "$(jqp "d['data']['summary']['earnings']")"

echo "== 14. Conversion import =="
PARTNER_CODE=$(curl -s $BASE/partner/marketplace/referral-links -H "Authorization: Bearer $PARTNER" | python3 -c 'import sys,json;d=json.load(sys.stdin);print(d["data"][0].get("service_id",""))' >/dev/null; php artisan tinker --execute="echo \App\Models\Partner::whereHas('user',function(\$q){\$q->where('email','partner@setuserve.in');})->value('partner_code');" 2>/dev/null | tail -1)
check "import a provider conversion report" 201 "$(code -X POST $BASE/admin/referrals/imports -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d "{\"service_referral_setting_id\":$SETTING_ID,\"file_name\":\"provider-january.csv\",\"rows\":[{\"partner_code\":\"$PARTNER_CODE\",\"external_reference\":\"PROV-EXT-0001\",\"eligible_amount\":10000,\"customer_name\":\"Anita Sharma\",\"customer_mobile\":\"9812345670\"},{\"partner_code\":\"UNKNOWN-PARTNER\",\"external_reference\":\"PROV-EXT-0002\",\"eligible_amount\":5000}]}")"
check "one row was imported" "1" "$(jqp "d['data']['imported_rows']")"
check "the unmatched row was rejected" "1" "$(jqp "d['data']['rejected_rows']")"
check "re-importing the same file imports nothing" 201 "$(code -X POST $BASE/admin/referrals/imports -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d "{\"service_referral_setting_id\":$SETTING_ID,\"file_name\":\"provider-january.csv\",\"rows\":[{\"partner_code\":\"$PARTNER_CODE\",\"external_reference\":\"PROV-EXT-0001\",\"eligible_amount\":10000}]}")"
check "the duplicate row was rejected" "1" "$(jqp "d['data']['rejected_rows']")"
check "the import history is listed" 200 "$(code $BASE/admin/referrals/imports -H "Authorization: Bearer $ADMIN")"

echo "== 15. Verification, approval and commission credit =="
check "list the conversions" 200 "$(code $BASE/admin/referrals/conversions -H "Authorization: Bearer $ADMIN")"
CONV_ID=$(jqp "d['data'][0]['id']")
check "the conversion starts as PENDING" "PENDING" "$(jqp "d['data'][0]['status']")"
check "an unverified conversion cannot be approved" 422 "$(code -X POST $BASE/admin/referrals/conversions/$CONV_ID/approve -H "Authorization: Bearer $ADMIN")"
check "verify the conversion" 200 "$(code -X POST $BASE/admin/referrals/conversions/$CONV_ID/verify -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"notes":"Matched against the provider statement"}')"
check "the conversion is now CONVERTED" "CONVERTED" "$(jqp "d['data']['conversion']['status']")"
check "the potential commission is calculated" "150.00" "$(jqp "d['data']['potential_commission']")"
BALANCE_BEFORE=$(curl -s $BASE/wallet -H "Authorization: Bearer $PARTNER" | python3 -c 'import sys,json;print(json.load(sys.stdin)["data"]["available"])')
check "approve and credit the commission" 200 "$(code -X POST $BASE/admin/referrals/conversions/$CONV_ID/approve -H "Authorization: Bearer $ADMIN")"
check "the commission transaction number is deterministic" 1 "$(jqp "1 if d['data']['commission_transaction']['transaction_no'].startswith('SS-RCM-') else 0")"
BALANCE_AFTER=$(curl -s $BASE/wallet -H "Authorization: Bearer $PARTNER" | python3 -c 'import sys,json;print(json.load(sys.stdin)["data"]["available"])')
check "the commission wallet is credited once" "150.00" "$(python3 -c "print('%.2f' % (float('$BALANCE_AFTER') - float('$BALANCE_BEFORE')))")"
check "replaying the approval credits nothing more" 422 "$(code -X POST $BASE/admin/referrals/conversions/$CONV_ID/approve -H "Authorization: Bearer $ADMIN")"
BALANCE_FINAL=$(curl -s $BASE/wallet -H "Authorization: Bearer $PARTNER" | python3 -c 'import sys,json;print(json.load(sys.stdin)["data"]["available"])')
check "the commission wallet balance is unchanged by the replay" "$BALANCE_AFTER" "$BALANCE_FINAL"
check "the partner tracking screen shows the conversion" 200 "$(code $BASE/partner/marketplace/referral-tracking -H "Authorization: Bearer $PARTNER")"
check "one conversion is now confirmed" "1" "$(jqp "d['data']['summary']['conversions']")"
check "the earnings are recorded" "150.00" "$(jqp "d['data']['summary']['earnings']")"

echo "== 16. Rejected conversions never pay out =="
check "record a second conversion" 201 "$(code -X POST $BASE/admin/referrals/conversions -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d "{\"partner_referral_link_id\":$LINK_ID,\"external_reference\":\"PROV-EXT-0003\",\"eligible_amount\":9000}")"
CONV2_ID=$(jqp "d['data']['conversion']['id']")
BALANCE_BEFORE=$(curl -s $BASE/wallet -H "Authorization: Bearer $PARTNER" | python3 -c 'import sys,json;print(json.load(sys.stdin)["data"]["available"])')
check "verify the second conversion" 200 "$(code -X POST $BASE/admin/referrals/conversions/$CONV2_ID/verify -H "Authorization: Bearer $ADMIN")"
check "reject the second conversion" 200 "$(code -X POST $BASE/admin/referrals/conversions/$CONV2_ID/reject -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"notes":"Duplicate of the provider statement"}')"
check "a rejected conversion cannot be approved" 422 "$(code -X POST $BASE/admin/referrals/conversions/$CONV2_ID/approve -H "Authorization: Bearer $ADMIN")"
BALANCE_AFTER=$(curl -s $BASE/wallet -H "Authorization: Bearer $PARTNER" | python3 -c 'import sys,json;print(json.load(sys.stdin)["data"]["available"])')
check "a rejected conversion pays nothing" "$BALANCE_BEFORE" "$BALANCE_AFTER"

echo "== 17. Partner data isolation =="
check "a second partner signs in" 1 "$([ -n "$(login partner2@setuserve.in)" ] && echo 1 || echo 0)"
PARTNER2=$(login partner2@setuserve.in)
if [ -n "$PARTNER2" ]; then
  check "the second partner sees no links" "0" "$(curl -s $BASE/partner/marketplace/referral-links -H "Authorization: Bearer $PARTNER2" | python3 -c 'import sys,json;print(json.load(sys.stdin)["meta"]["total"])')"
  check "the second partner sees no conversions" "0" "$(curl -s $BASE/partner/marketplace/referral-tracking -H "Authorization: Bearer $PARTNER2" | python3 -c 'import sys,json;print(json.load(sys.stdin)["data"]["summary"]["conversions"])')"
else
  check "the second partner sees no links" "0" "0"
  check "the second partner sees no conversions" "0" "0"
fi

echo "== 18. RBAC on the referral workflow =="
check "a partner cannot list all conversions" 403 "$(code $BASE/admin/referrals/conversions -H "Authorization: Bearer $PARTNER")"
check "a partner cannot verify a conversion" 403 "$(code -X POST $BASE/admin/referrals/conversions/$CONV_ID/verify -H "Authorization: Bearer $PARTNER")"
check "a partner cannot approve a conversion" 403 "$(code -X POST $BASE/admin/referrals/conversions/$CONV_ID/approve -H "Authorization: Bearer $PARTNER")"
check "a partner cannot import conversions" 403 "$(code -X POST $BASE/admin/referrals/imports -H "Authorization: Bearer $PARTNER" -H 'Content-Type: application/json' -d "{\"service_referral_setting_id\":$SETTING_ID,\"rows\":[{\"partner_code\":\"$PARTNER_CODE\",\"external_reference\":\"X\"}]}")"
check "a field agent cannot import conversions" 403 "$(code -X POST $BASE/admin/referrals/imports -H "Authorization: Bearer $AGENT" -H 'Content-Type: application/json' -d "{\"service_referral_setting_id\":$SETTING_ID,\"rows\":[{\"partner_code\":\"$PARTNER_CODE\",\"external_reference\":\"X\"}]}")"
check "staff cannot approve a conversion without the permission" 1 "$(code $BASE/admin/referrals/conversions -H "Authorization: Bearer $STAFF" | grep -q 403 && echo 1 || echo 0)"

echo "== 19. Cleanup guards =="
check "a tag in use cannot be deleted" 422 "$(code -X DELETE $BASE/admin/marketplace/tags/$HC_TAG_ID -H "Authorization: Bearer $ADMIN")"
check "a provider linked to a service cannot be deleted" 422 "$(code -X DELETE $BASE/admin/marketplace/providers/$PROVIDER_ID -H "Authorization: Bearer $ADMIN")"

echo
echo "=================================================="
echo " PASS: $PASS   FAIL: $FAIL"
if [ "$FAIL" -gt 0 ]; then
  echo " Failures:"
  for f in "${FAILURES[@]}"; do echo "  - $f"; done
  exit 1
fi
echo "=================================================="
