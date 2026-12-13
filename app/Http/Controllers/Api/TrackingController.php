<?php

namespace App\Http\Controllers\Api;

use App\Models\Application;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TrackingController
{
    /**
     * Public service tracking. Requires the application code AND the mobile
     * number registered on the application. Sensitive customer data, internal
     * remarks and documents are never returned here.
     */
    public function track(Request $request): JsonResponse
    {
        $data = $request->validate([
            'application_code' => ['required', 'string', 'max:40'],
            'mobile' => ['required', 'string', 'max:20'],
        ]);

        $application = Application::with(['customer', 'service', 'product', 'statusHistory'])
            ->where('application_code', $data['application_code'])
            ->first();

        if (! $application || $application->customer?->mobile !== $data['mobile']) {
            return response()->json([
                'message' => 'We could not find an application with that ID and mobile number. Please check and try again.',
            ], 404);
        }

        $documents = $application->documents()->get(['doc_type', 'label', 'status']);

        $pending = $documents
            ->whereIn('status', ['pending', 'rejected'])
            ->map(fn ($d) => $d->label ?: $d->doc_type)
            ->values()
            ->all();

        return response()->json([
            'tracking' => [
                'application_code' => $application->application_code,
                'service' => $application->service?->name,
                'product' => $application->product?->name,
                'customer_name' => $application->customer?->name,
                'submitted_at' => $application->submitted_at?->toIso8601String(),
                'status' => $application->status,
                'last_updated_at' => $application->updated_at?->toIso8601String(),
                'document_status' => $documents->map(fn ($d) => [
                    'doc_type' => $d->doc_type,
                    'label' => $d->label,
                    'status' => $d->status,
                ])->values(),
                'pending_requirements' => $pending,
                'timeline' => $application->statusHistory->map(fn ($h) => [
                    'status' => $h->to_status,
                    'at' => $h->created_at?->toIso8601String(),
                ])->values(),
            ],
        ]);
    }
}
