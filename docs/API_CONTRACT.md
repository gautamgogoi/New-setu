# SetuServe API Contract

Base URL: `/api/v1` (Next.js rewrites `/api/*` to the Laravel service on port 8000).

Auth: Bearer token (Laravel Sanctum). Send `Authorization: Bearer <token>`.
Public endpoints are marked PUBLIC. All other endpoints require `auth:sanctum`.
Admin endpoints additionally require role/permission checks performed on the backend.

## Auth (`/api/v1/auth`)

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/auth/register` | PUBLIC | `{name,email,mobile,password,role?:'customer'|'retail_partner', centre_type?, business_name?, state?, district?}` | `{token, user}` |
| POST | `/auth/login` | PUBLIC | `{email,password}` | `{token, user}` |
| POST | `/auth/logout` | user | – | `{message}` |
| GET | `/auth/me` | user | – | `{user:{id,uid,name,email,mobile,status,role:{slug,label},permissions:[],state,district}}` |

## Public (`/api/v1/public`)

| Method | Path | Response |
|---|---|---|
| GET | `/public/settings` | `{group,key,value}[]` — website settings (site name, tagline, contact, addresses, social links, hero copy, FAQs, testimonials, stats) |
| GET | `/public/services` | `{categories:[{id,name,slug,icon,description,services:[{id,name,slug,description,eligibility,instructions,customer_price,partner_service_charge,is_loan_service,products:[{id,name,slug,description,customer_price,partner_service_charge}]}]}]}` |
| GET | `/public/services/{slug}` | single service with products |
| GET | `/public/blog` | `{posts:[{id,title,slug,excerpt,featured_image_path,published_at,blog_category:{name,slug},seo_title,seo_description}]}` |
| GET | `/public/blog/{slug}` | `{post:{...full content, blog_category, author:{name}}}` |
| GET | `/public/testimonials` | `{testimonials:[{id,quote,name,designation,city}]}` |
| GET | `/public/faqs` | `{faqs:[{id,question,answer,group}]}` |
| GET | `/public/stats` | `{stats:[{label,value}]}` network counters |
| GET | `/public/stats/summary` | `{partners,agents,distributors,applications,states,centres}` |
| POST | `/public/track` | `{application_code, mobile}` → tracking payload (see tracking) |
| POST | `/public/partner/register` | partner onboarding application |
| POST | `/public/field-agent/register` | field agent application |

## Dashboard (`/api/v1/dashboard`)

GET `/dashboard` → aggregated stats for the signed-in role.
GET `/dashboard/charts?range=daily|weekly|monthly|yearly` → series data.
Response shape: `{cards:[{key,label,value,unit,trend?}], charts:{applications:[], revenue:[], partners:[], status_distribution:[]}, recent_activity:[], pending_approvals:{partners,applications,commission,payouts,tickets}}`

## Partners (`/api/v1/partners`)

GET `/partners` (query: `search,status,state,district,centre_type,page`) → paginated `{data:[],meta:{current_page,last_page,total}}`
GET `/partners/{id}` → partner + documents + centre + wallet + applications
POST `/partners` → create (field_agent/partner registration)
PATCH `/partners/{id}` → update
POST `/partners/{id}/approve` `{remarks?}` → approve (activates partner id, creates wallet)
POST `/partners/{id}/reject` `{reason}` → reject
POST `/partners/{id}/suspend` `{reason}`
POST `/partners/{id}/reactivate`
POST `/partners/{id}/assign` `{field_agent_id?}`
GET `/partners/{id}/wallet`
GET `/partners/{id}/commission`
GET `/partners/{id}/applications`

## Employees / RMs (`/api/v1/employees`, `/api/v1/rms`)

GET/POST/PATCH/DELETE `/employees`, `/rms` with the same pagination envelope.
Employee body: `{name,email,mobile,department,designation,state,district,reporting_manager_id?,joining_date?,salary?,status,permissions?:[]}`
RM body: `{name,email,mobile,service_category_ids:[],states:[],districts:[],workload_limit,status}`

## Services & Products (`/api/v1/services`)

GET `/services/categories`, POST/PATCH/DELETE `/services/categories`
GET `/services`, GET `/services/{id}`, POST/PATCH/DELETE `/services`
GET `/services/{id}/products`, POST/PATCH/DELETE `/services/products`
GET `/services/{id}/pricing`, POST/PATCH `/services/pricing`
GET `/services/{id}/document-rules`, POST/PATCH/DELETE `/services/document-rules`
PATCH `/services/{id}/visibility` `{is_visible,is_active}`

## Form builder (`/api/v1/forms`)

GET `/forms`, GET `/forms/{id}` (returns `{data:{form,versions,current_version,draft_version,published_version,sections}}` → sections → fields → conditions)
By default the **live published** sections are returned, so a partner can never see an unpublished
draft. The form builder asks for the draft explicitly with `GET /forms/{id}?version=draft`.
POST `/forms` `{title,service_id?,product_id?,description?,instructions?}` → draft
POST `/forms/{id}/versions` → new version (clone)
PATCH `/forms/{id}` → update draft
PUT `/forms/{id}/sections` → replace sections/fields/conditions of the draft version
POST `/forms/{id}/publish` → publish version (status=published)
POST `/forms/{id}/duplicate`
POST `/forms/ai-generate` `{prompt, service_id?, product_id?, form_id?}` → proposed draft form (never auto-published)
GET `/forms/{id}/preview`

### Draft safety

- Editing a form, generating an AI proposal, or cloning a version never unpublishes a live form.
  A form that has a published version stays `published` and keeps serving the published sections
  while the new content sits in a separate draft version.
- `PUT /forms/{id}/sections` creates a draft version automatically when the form has none.
- Only `POST /forms/{id}/publish` moves the draft live: the previous published version is archived
  and the form's `current_version` points at the newly published version.

### AI form generation

`POST /forms/ai-generate` returns:

```json
{
  "data": {
    "draft_id": 12,
    "form": { "id": 12, "status": "draft", "generated_by": "openrouter" },
    "version": { "id": 31, "version": 2, "status": "draft" },
    "status": "draft",
    "published": false,
    "provider": "openrouter",
    "fallback": false,
    "sections": [ { "title": "…", "fields": [ { "type": "short_text", "field_type": "short_text", "label": "…", "name": "…", "key": "…", "required": true, "is_required": true, "is_document": false, "is_document_upload": false, "options": [] } ] } ],
    "proposal": { "title": "…", "description": "…", "instructions": "…", "sections": [ … ] }
  }
}
```

- `provider` is `openrouter` when the OpenRouter API was reached, otherwise `local`.
- `fallback` is `true` when OpenRouter was enabled but the request failed and the deterministic
  offline generator produced the draft instead. The local generator is **not** an external AI model.
- The proposal is always written to a draft version. `status` stays `draft` and `published` stays
  `false`: an administrator must review the draft and call `POST /forms/{id}/publish` explicitly.
- When `form_id` is supplied the proposal replaces the sections of that form's draft version (no
  orphan form is created). When it is omitted a new draft form is created.
- Every field type is normalised to the canonical vocabulary: `short_text`, `long_text`, `number`,
  `mobile`, `email`, `date`, `dropdown`, `multi_select`, `radio`, `checkbox`, `file_upload`, `pan`,
  `address`, `pincode`, `bank_details`, `declaration`, `signature`.


## Applications (`/api/v1/applications`)

GET `/applications` (query `status,service_id,partner_id,rm_id,search,date_from,date_to,page`)
GET `/applications/{id}` → application + responses + documents + status history + remarks + assignments
POST `/applications` `{customer:{name,mobile,email?,state?,district?,pan_number?,address?}, service_id, product_id?, responses:{field:value}, documents:[{doc_type,label,file}], consent:true}` → creates customer, debits wallet, creates application
PATCH `/applications/{id}` → update (only before completion)
POST `/applications/{id}/status` `{status, remarks?, reason?}` → validated transition, writes history
POST `/applications/{id}/assign` `{assigned_to, note?}`
POST `/applications/{id}/remarks` `{body, is_internal}`
POST `/applications/{id}/documents` (multipart) → upload
POST `/applications/{id}/documents/{docId}/verify` `{result:'verified'|'rejected', remarks?}`
GET `/applications/{id}/documents/{docId}` → authorised file download
POST `/applications/{id}/disbursement` `{actual_disbursed_amount, disbursement_date, bank_lender, transaction_reference, proof?, remarks?}`
POST `/applications/{id}/disbursement/{disbursementId}/verify` → triggers commission
GET `/applications/queue` → RM queue grouped by status

## Customers (`/api/v1/customers`)

GET `/customers`, GET `/customers/{id}`, POST `/customers`, PATCH `/customers/{id}`
GET `/customers/{id}/applications`

## Wallet (`/api/v1/wallet`)

GET `/wallet` → `{balance,total_recharged,total_deducted,total_credited_commission,total_paid,available,pending,transactions:{data,meta}}`
GET `/wallet/transactions` (filters `type,direction,date_from,date_to,page`)
POST `/wallet/recharge` `{amount}` → creates payment order `{payment_order_id, amount, currency, gateway, gateway_order_id, key_id, razorpay}` (gateway credentials read from server settings only)
POST `/wallet/recharge/verify` `{razorpay_order_id, razorpay_payment_id, razorpay_signature}` → idempotent credit
GET `/wallet/statement?from=&to=` → ledger rows for PDF/Excel statement
GET `/wallet/payouts`, POST `/wallet/payouts` `{amount}` → payout request
POST `/wallet/payouts/{id}/cancel`

## Commission (`/api/v1/commission`)

GET `/commission` (filters `status,beneficiary_type,date_from,date_to,page`) → list with beneficiary, application, amount
GET `/commission/summary` → `{generated,pending,approved,credited,paid_out,reversed}`
POST `/commission/{id}/approve` `{remarks?}`
POST `/commission/{id}/reject` `{reason}`
POST `/commission/{id}/reverse` `{amount, reason}`
GET `/commission/configurations`, POST `/commission/configurations`, PATCH `/commission/configurations/{id}`
GET `/commission/payouts`, POST `/commission/payouts/{id}/approve`, POST `/commission/payouts/{id}/reject`
GET `/commission/wallet-statement`

## Blog (`/api/v1/blog`)

GET `/blog`, GET `/blog/{id}`, POST/PATCH/DELETE `/blog`, POST `/blog/{id}/publish`, POST `/blog/{id}/unpublish`
GET/POST/PATCH/DELETE `/blog/categories`

## Tickets, notifications, settings, reports

GET/POST `/tickets`, GET `/tickets/{id}`, POST `/tickets/{id}/messages`, POST `/tickets/{id}/assign`, PATCH `/tickets/{id}`
GET `/notifications` (in-app), POST `/notifications/read`
GET/POST `/notification-templates`, PATCH `/notification-templates/{id}`
GET `/settings/{group}`, PUT `/settings/{group}` (super admin only), GET `/audit-logs`

### Settings groups

`general`, `application`, `wallet`, `commission`, `payment`, `sms`, `email`, `whatsapp`, `ai`,
`website`, `notification`.

`GET /settings/{group}` → `{group, data:{key:value}, meta:{key:{type,is_secret}}}`. Secret values are
masked in the response and are never sent to the browser.

`PUT /settings/{group}` requires the super admin (except the `website` group, which needs
`settings.edit`) and takes a nested payload:

```json
{
  "settings": {
    "enabled": { "value": true, "type": "boolean", "is_secret": false },
    "openrouter_api_key": { "value": "sk-or-…", "type": "string", "is_secret": true }
  }
}
```

Sending a blank or already-masked secret keeps the stored value unchanged.

### AI / OpenRouter settings

The `ai` group holds the OpenRouter configuration. The API key is stored in the database, not in
`.env`, and is only ever read server-side:

| Key | Type | Secret | Default |
|---|---|---|---|
| `enabled` | boolean | no | `false` |
| `openrouter_api_key` | string | yes | `""` |
| `openrouter_model` | string | no | `openai/gpt-4o-mini` |
| `openrouter_base_url` | string | no | `https://openrouter.ai/api/v1` |
| `site_url` | string | no | `""` |
| `app_name` | string | no | `SetuServe` |

When `enabled` is `true` and a key is present, form proposals are generated through the
OpenRouter chat completions API. If the provider fails, the request falls back to the local
deterministic generator and the response reports `provider: "local"` with `fallback: true`.


GET `/reports/{type}` where type ∈ `partners|applications|service-charges|wallet|commission|payouts|disbursements|rm-workload|agents|tickets`
→ `{columns:[{key,label}], rows:[{...}], totals:{...}}`
GET `/reports/{type}/export?format=pdf|xlsx` → file download

## SEO (`/api/v1/seo`)

All SEO management endpoints require `auth:sanctum` plus the matching
`seo.*` permission. Every collection endpoint returns a paginated envelope
`{data:[...], meta:{current_page,last_page,total,...}}`; writes return the
stored record.

### Public read endpoints (`/api/v1/public/seo`)

| Method | Path | Response |
|---|---|---|
| GET | `/public/seo/locations` | service-area list used by the locations page and the sitemap |
| GET | `/public/seo/locations/{slug}` | one service area |
| GET | `/public/seo/faqs` | published FAQs |
| GET | `/public/seo/contents` | published content pages |
| GET | `/public/seo/contents/{slug}` | one content page |
| GET | `/public/seo/business` | business profile(s) used for the local-business schema |
| GET | `/public/seo/metadata` | page metadata records |

### Sitemap and crawler files (`/api/v1/public/seo/files`)

| Method | Path | Response |
|---|---|---|
| GET | `/public/seo/files/sitemap-index` | sitemap index XML |
| GET | `/public/seo/files/sitemap/{type}` | one sitemap XML — `{type}` ∈ `pages\|services\|categories\|locations\|blog` |
| GET | `/public/seo/files/robots` | `robots.txt` |
| GET | `/public/seo/files/llms` | `llms.txt` |

### Metadata and keywords

| Method | Path |
|---|---|
| GET | `/seo/metadata` |
| POST | `/seo/metadata` |
| GET | `/seo/metadata/{id}` |
| PATCH | `/seo/metadata/{id}` |
| DELETE | `/seo/metadata/{id}` |
| GET | `/seo/keywords` |
| POST | `/seo/keywords` |
| PATCH | `/seo/keywords/{id}` |
| DELETE | `/seo/keywords/{id}` |
| GET | `/seo/keyword-mappings` |
| POST | `/seo/keyword-mappings` |
| DELETE | `/seo/keyword-mappings/{id}` |

### Locations, service areas, content and FAQs

| Method | Path |
|---|---|
| GET · POST | `/seo/locations` |
| GET · PATCH · DELETE | `/seo/locations/{id}` |
| GET · POST | `/seo/service-areas` |
| PATCH | `/seo/service-areas/{id}` |
| DELETE | `/seo/service-areas/{id}` |
| GET · POST | `/seo/contents` |
| GET · PATCH · DELETE | `/seo/contents/{id}` |
| GET · POST | `/seo/faqs` |
| PATCH | `/seo/faqs/{id}` |
| DELETE | `/seo/faqs/{id}` |

### Redirects and internal links

| Method | Path |
|---|---|
| GET · POST | `/seo/redirects` |
| PATCH · DELETE | `/seo/redirects/{id}` |
| GET · POST | `/seo/internal-links` |
| PATCH · DELETE | `/seo/internal-links/{id}` |

### Settings, business profiles, schema and social profiles

| Method | Path |
|---|---|
| GET · POST | `/seo/settings` |
| PATCH · DELETE | `/seo/settings/{id}` |
| GET · POST | `/seo/business-profiles` |
| PATCH · DELETE | `/seo/business-profiles/{id}` |
| GET · POST | `/seo/schema-settings` |
| DELETE | `/seo/schema-settings/{id}` |
| GET · POST | `/seo/social-profiles` |
| PATCH · DELETE | `/seo/social-profiles/{id}` |

### Audit, sitemaps, local checklist and analytics

| Method | Path | Response |
|---|---|---|
| GET | `/seo/dashboard` | SEO summary counters |
| GET | `/seo/dashboard/pages` | per-page SEO overview |
| POST | `/seo/audit/run` | starts a fresh audit |
| GET | `/seo/audit/findings` | audit findings |
| POST | `/seo/audit/findings/{id}/resolve` | marks a finding resolved |
| GET | `/seo/sitemaps` | sitemap overview (canonical origin, counts) |
| GET | `/seo/sitemaps/{type}` | the URLs of one sitemap |
| GET | `/seo/local-checklist` | local-SEO checklist state |
| GET | `/seo/analytics` | which verification properties are configured (`gsc_property`, `ga4_measurement_id`, `gtm_container_id`, `bing_verification`, `google_verification`) |

The analytics endpoint reports **whether** a property is configured. It does
not return traffic, ranking or impression figures — the application does not
fetch them from Google.

## Error format

`{message: string, errors?: {field: [messages]}}` with proper HTTP status codes.
