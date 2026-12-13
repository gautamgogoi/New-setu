<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ChecksPermissions;
use App\Http\Controllers\Controller;
use App\Http\Requests\ReportRequest;
use App\Services\ReportBuilder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportController extends Controller
{
    use ChecksPermissions;

    public function __construct(private ReportBuilder $builder) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize($request, 'reports.view');

        $types = $this->visibleTypes($request);

        return response()->json([
            'data' => array_values(array_map(fn ($type) => [
                'type' => $type,
                'title' => ReportBuilder::TITLES[$type] ?? $type,
            ], $types)),
        ]);
    }

    /**
     * The report types the signed in user may open.
     *
     * A Retail Partner only ever sees the reports that describe their own
     * book of business; the network wide reports stay with the back office.
     *
     * @return array<int, string>
     */
    protected function visibleTypes(Request $request): array
    {
        $user = $request->user();

        if ($user && $user->hasRole('retail_partner')) {
            return array_values(array_intersect(ReportBuilder::TYPES, ReportBuilder::PARTNER_TYPES));
        }

        return ReportBuilder::TYPES;
    }

    public function show(ReportRequest $request, string $type): JsonResponse
    {
        $this->authorize($request, 'reports.view');

        if (! in_array($type, ReportBuilder::TYPES, true)) {
            return response()->json(['message' => 'Unknown report type: '.$type], 404);
        }

        if (! in_array($type, $this->visibleTypes($request), true)) {
            return response()->json(['message' => 'This report is not available to your role.'], 403);
        }

        $report = $this->builder->build($type, $request);

        return response()->json([
            'type' => $report['type'],
            'title' => ReportBuilder::TITLES[$type] ?? $type,
            'period' => [
                'date_from' => $request->input('date_from'),
                'date_to' => $request->input('date_to'),
            ],
            'columns' => $report['columns'],
            'rows' => $report['rows'],
            'totals' => $report['totals'],
        ]);
    }
}
