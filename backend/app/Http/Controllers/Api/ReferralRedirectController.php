<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PartnerReferralLink;
use App\Services\ReferralService;
use Illuminate\Http\Request;

/**
 * The public redirect that records a referral click.
 *
 * This endpoint only records intent. It never creates a conversion and never
 * creates commission — that requires an admin verification.
 */
class ReferralRedirectController extends Controller
{
    public function __construct(private readonly ReferralService $referralService) {}

    public function redirect(Request $request, string $code)
    {
        $link = PartnerReferralLink::where('partner_referral_code_id', function ($query) use ($code) {
            $query->select('id')->from('partner_referral_codes')->where('code', $code);
        })->first();

        if (! $link) {
            $link = PartnerReferralLink::where('id', ctype_digit($code) ? (int) $code : 0)->first();
        }

        if (! $link) {
            abort(404, 'This referral link is no longer available.');
        }

        $click = $this->referralService->recordClick(
            $link,
            $request->ip(),
            $request->userAgent(),
            $request->headers->get('referer')
        );

        $this->referralService->markRedirected($click);

        return redirect()->away($link->url);
    }
}
