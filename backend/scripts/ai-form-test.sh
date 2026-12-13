#!/usr/bin/env bash
# Acceptance tests for the AI assisted form builder.
# Exercises: the ai settings group, the OpenRouter configuration surface,
# draft-only generation, canonical field types, provider honesty (a failing
# provider must fall back to the local generator and say so) and the manual
# publish step.
set -u

if [ "${RESET_DB:-0}" = "1" ]; then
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
code() { curl -s -o /tmp/aibody.json -w "%{http_code}" "$@"; }
jqp() { python3 -c "import json;d=json.load(open('/tmp/aibody.json'));print($1)" 2>/dev/null || echo ""; }

ADMIN=$(curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' -d '{"email":"admin@setuserve.in","password":"SetuServe@2026"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
AUTH="Authorization: Bearer $ADMIN"

CANONICAL='short_text long_text number mobile email date dropdown multi_select radio checkbox file_upload pan address pincode bank_details declaration signature'

echo "== 1. AI settings group =="
check "GET /settings/ai" 200 "$(code $BASE/settings/ai -H "$AUTH")"
check "ai group returned" "ai" "$(jqp "d.get('group')")"
for key in enabled openrouter_api_key openrouter_model openrouter_base_url site_url app_name; do
  check "ai setting present: $key" "True" "$(jqp "('$key' in d.get('data',{}))")"
done
check "api key marked secret" "True" "$(jqp "d.get('meta',{}).get('openrouter_api_key',{}).get('is_secret')")"
check "enabled is a boolean setting" "boolean" "$(jqp "d.get('meta',{}).get('enabled',{}).get('type')")"

echo "== 2. Settings update contract =="
check "PUT /settings/ai with the nested payload" 200 "$(code -X PUT $BASE/settings/ai -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"settings":{"enabled":{"value":false,"type":"boolean","is_secret":false},"openrouter_api_key":{"value":"sk-or-acceptance-test-key","type":"string","is_secret":true},"openrouter_model":{"value":"openai/gpt-4o-mini","type":"string","is_secret":false}}}')"
check "PUT /settings/ai without the settings wrapper -> 422" 422 "$(code -X PUT $BASE/settings/ai -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"enabled":true}')"

curl -s -o /tmp/aibody.json $BASE/settings/ai -H "$AUTH"
check "api key is masked in the response" "True" "$(jqp "d['data'].get('openrouter_api_key','').startswith('*')")"

# A masked value sent back must not overwrite the stored credential.
curl -s -o /dev/null -X PUT $BASE/settings/ai -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"settings":{"openrouter_api_key":{"value":"************","type":"string","is_secret":true}}}'
STORED=$(cd "$(dirname "$0")/.." && php artisan tinker --execute="echo App\Models\SystemSetting::where('key','ai.openrouter_api_key')->value('value');" 2>/dev/null | tail -1)
check "masked secret did not overwrite the stored key" "sk-or-acceptance-test-key" "$STORED"

echo "== 3. Draft-only generation =="
check "POST /forms/ai-generate without a prompt -> 422" 422 "$(code -X POST $BASE/forms/ai-generate -H "$AUTH" -H 'Content-Type: application/json' -d '{"service_id":1}')"
check "POST /forms/ai-generate" 201 "$(code -X POST $BASE/forms/ai-generate -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"prompt":"Personal loan application form for salaried applicants","service_id":1}')"

DRAFT_ID=$(jqp "d['data'].get('draft_id')")
check "a draft id was returned" "True" "$(jqp "bool(d['data'].get('draft_id'))")"
check "status is draft" "draft" "$(jqp "d['data'].get('status')")"
check "published is false" "False" "$(jqp "d['data'].get('published')")"
check "sections were returned" "True" "$(jqp "len(d['data'].get('sections') or [])>0")"
check "proposal sections were returned" "True" "$(jqp "len((d['data'].get('proposal') or {}).get('sections') or [])>0")"
check "provider is reported" "True" "$(jqp "d['data'].get('provider') in ('local','openrouter')")"

echo "== 4. Canonical field types =="
# Every generated field must use a type the frontend renderer understands.
NON_CANONICAL=$(python3 - <<'PY'
import json
canonical = set("""short_text long_text number mobile email date dropdown multi_select radio checkbox file_upload pan address pincode bank_details declaration signature""".split())
try:
    d = json.load(open('/tmp/aibody.json'))
    types = {f.get("type") for s in d["data"]["sections"] for f in s["fields"]}
except Exception:
    types = set()
print("none" if not (types - canonical) else ",".join(sorted(types - canonical)))
PY
)
check "every generated field uses a canonical type" "none" "$NON_CANONICAL"

echo "== 5. Provider honesty =="
# A deliberately broken OpenRouter configuration must fall back to the local
# generator, and the response must say so instead of claiming a model ran.
curl -s -o /dev/null -X PUT $BASE/settings/ai -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"settings":{"enabled":{"value":true,"type":"boolean","is_secret":false},"openrouter_api_key":{"value":"sk-or-invalid-key-for-fallback-test","type":"string","is_secret":true},"openrouter_base_url":{"value":"http://127.0.0.1:9/v1","type":"string","is_secret":false}}}'

check "POST /forms/ai-generate with an unreachable provider" 201 "$(code -X POST $BASE/forms/ai-generate -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"prompt":"Business loan with document upload","service_id":1}')"
check "fallback provider is reported honestly" "local" "$(jqp "d['data'].get('provider')")"
check "fallback flag is set" "True" "$(jqp "d['data'].get('fallback')")"
check "fallback still returns sections" "True" "$(jqp "len(d['data'].get('sections') or [])>0")"

echo "== 6. The proposal targets the open draft =="
FORM_COUNT_BEFORE=$(curl -s "$BASE/forms?per_page=100" -H "$AUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["meta"]["total"])')
check "POST /forms/ai-generate with form_id" 201 "$(code -X POST $BASE/forms/ai-generate -H "$AUTH" -H 'Content-Type: application/json' \
  -d "{\"prompt\":\"Business loan with document upload\",\"form_id\":$DRAFT_ID}")"
check "the same draft was reused" "$DRAFT_ID" "$(jqp "d['data'].get('draft_id')")"
FORM_COUNT_AFTER=$(curl -s "$BASE/forms?per_page=100" -H "$AUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["meta"]["total"])')
check "no orphan form was created" "$FORM_COUNT_BEFORE" "$FORM_COUNT_AFTER"

echo "== 7. Publish is an explicit step =="
check "GET /forms/$DRAFT_ID" 200 "$(code $BASE/forms/$DRAFT_ID -H "$AUTH")"
check "the form detail exposes the draft sections" "True" "$(jqp "len(d['data'].get('sections') or [])>0")"
check "the form is still a draft" "draft" "$(jqp "d['data']['form'].get('status')")"
check "POST /forms/$DRAFT_ID/publish" 200 "$(code -X POST $BASE/forms/$DRAFT_ID/publish -H "$AUTH" -H 'Content-Type: application/json' -d '{}')"
check "the form is published after the explicit publish" "published" "$(jqp "d['data']['form'].get('status')")"

echo "== 8. A published form stays live while a draft is prepared =="
check "create a form to publish" 201 "$(code -X POST $BASE/forms -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"title":"Live Form Safety Check","service_id":1}')"
LIVE_ID=$(jqp "d['data'].get('id')")
check "the new form has an id" "True" "$(jqp "bool(d['data'].get('id'))")"

check "add sections to the form" 200 "$(code -X PUT $BASE/forms/$LIVE_ID/sections -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"sections":[{"title":"Live Section","order":1,"fields":[{"type":"short_text","label":"Live Field","key":"live_field","required":true,"is_document":false,"options":[],"order":1}]}]}')"
check "publish the form" 200 "$(code -X POST $BASE/forms/$LIVE_ID/publish -H "$AUTH" -H 'Content-Type: application/json' -d '{}')"
check "the form is published" "published" "$(jqp "d['data']['form'].get('status')")"

LIVE_SECTIONS=$(curl -s $BASE/forms/$LIVE_ID -H "$AUTH" | python3 -c 'import sys,json;print(len(json.load(sys.stdin)["data"]["sections"]))')

check "generate an AI proposal against the published form" 201 "$(code -X POST $BASE/forms/ai-generate -H "$AUTH" -H 'Content-Type: application/json' \
  -d "{\"prompt\":\"Personal loan application form\",\"form_id\":$LIVE_ID}")"

curl -s -o /tmp/aibody.json $BASE/forms/$LIVE_ID -H "$AUTH"
check "the published form is still published" "published" "$(jqp "d['data']['form'].get('status')")"
check "the live version still serves its sections" "$LIVE_SECTIONS" "$(jqp "len(d['data'].get('sections') or [])")"
check "a separate draft version holds the proposal" "True" "$(jqp "(d['data'].get('draft_version') or {}).get('id') != (d['data'].get('published_version') or {}).get('id')")"

curl -s -o /tmp/aibody.json "$BASE/forms/$LIVE_ID?version=draft" -H "$AUTH"
check "the builder can read the draft version" "True" "$(jqp "len(d['data'].get('sections') or [])>0")"

PUBLISHED_TOTAL=$(curl -s "$BASE/forms?status=published" -H "$AUTH" | python3 -c 'import sys,json;print(json.load(sys.stdin)["meta"]["total"])')
check "the published form is still offered to partners" "True" "$([ "$PUBLISHED_TOTAL" -ge 1 ] && echo True || echo False)"

echo
echo "PASS: $PASS   FAIL: $FAIL"
if [ ${#FAILURES[@]} -gt 0 ] 2>/dev/null; then printf "Failures:\n - %s\n" "${FAILURES[@]+"${FAILURES[@]}"}"; fi
exit $([ $FAIL -eq 0 ] && echo 0 || echo 1)
