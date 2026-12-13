<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\LoginHistory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The login history of the signed in account.
 *
 * The list is always scoped to the signed in user, so a Master Distributor
 * only ever sees their own sign-in attempts.
 */
class MasterDistributorLoginHistoryController extends Controller
{
    use InteractsWithApi;

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        abort_if(! $user, 401);

        $rows = LoginHistory::where('user_id', $user->id)
            ->orderByDesc('id')
            ->limit(50)
            ->get();

        return $this->ok($rows->map(fn (LoginHistory $row) => [
            'id' => $row->id,
            'identifier' => $row->identifier,
            'ip_address' => $row->ip_address,
            'device' => $row->device,
            'user_agent' => $row->user_agent,
            'status' => $row->status,
            'remarks' => $row->remarks,
            'logged_in_at' => $row->logged_in_at?->toIso8601String(),
        ])->values());
    }
}
