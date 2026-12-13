<?php

namespace App\Http\Controllers\Api;

use App\Exports\ReportExport;
use App\Http\Controllers\Concerns\ChecksPermissions;
use App\Http\Controllers\Controller;
use App\Http\Requests\ExportReportRequest;
use App\Services\ReportBuilder;
use Barryvdh\DomPDF\Facade\Pdf;
use Dompdf\Dompdf;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\HeaderUtils;
use Maatwebsite\Excel\Facades\Excel;

class ReportExportController extends Controller
{
    use ChecksPermissions;

    public const COMPANY = 'ScoreCare Solutions OPC Private Limited';

    public function __construct(private ReportBuilder $builder) {}

    public function __invoke(ExportReportRequest $request, string $type)
    {
        $this->authorize($request, 'reports.export');

        if (! in_array($type, ReportBuilder::TYPES, true)) {
            return response()->json(['message' => 'Unknown report type: '.$type], 404);
        }

        if ($request->user()?->hasRole('retail_partner')
            && ! in_array($type, ReportBuilder::PARTNER_TYPES, true)) {
            return response()->json(['message' => 'This report is not available to your role.'], 403);
        }

        $format = strtolower((string) ($request->input('format') ?: 'pdf'));

        if (! in_array($format, ['pdf', 'xlsx'], true)) {
            return response()->json(['message' => 'Unsupported export format: '.$format], 422);
        }

        $report = $this->builder->build($type, $request);
        $title = ReportBuilder::TITLES[$type] ?? ucfirst(str_replace('-', ' ', $type));
        $filename = $this->filename($type, $format, $request);

        if ($format === 'xlsx') {
            return Excel::download(
                new ReportExport($report['columns'], $report['rows'], $report['totals'], $title),
                $filename,
                'Xlsx',
                ['Content-Disposition' => 'attachment; filename="'.$filename.'"']
            );
        }

        $dompdf = Pdf::loadHTML($this->html($report, $title, $request))
            ->setPaper('a4', 'portrait')
            ->setOptions(['isRemoteEnabled' => false, 'isPhpEnabled' => false])
            ->getDomPDF();

        $dompdf->render();

        $this->stampFooter($dompdf);

        $output = $dompdf->output();

        return response($output, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => HeaderUtils::makeDisposition('attachment', $filename, $filename),
            'Content-Length' => (string) strlen($output),
        ]);
    }

    /**
     * Add the confidentiality footer and "Page X of Y" numbering to every page.
     */
    private function stampFooter(Dompdf $dompdf): void
    {
        $canvas = $dompdf->getCanvas();

        $canvas->page_text(
            40,
            32,
            'SetuServe | Confidential - For internal use only | ScoreCare Solutions OPC Private Limited',
            'helvetica',
            8,
            [0.42, 0.45, 0.5]
        );

        $canvas->page_text(
            460,
            32,
            'Page {PAGE_NUM} of {PAGE_COUNT}',
            'helvetica',
            8,
            [0.42, 0.45, 0.5]
        );
    }

    private function filename(string $type, string $format, ExportReportRequest $request): string
    {
        $from = $request->input('date_from');
        $to = $request->input('date_to');

        $period = match (true) {
            (bool) $from && (bool) $to => $from.'_to_'.$to,
            (bool) $from => 'from_'.$from,
            (bool) $to => 'to_'.$to,
            default => 'all',
        };

        return 'setuserve-'.str_replace('-', '_', $type).'-report-'.$period.'.'.$format;
    }

    /**
     * @param  array{columns: array, rows: array, totals: array}  $report
     */
    private function html(array $report, string $title, ExportReportRequest $request): string
    {
        $period = $this->periodLabel($request);
        $generatedAt = now()->format('d M Y, h:i A');

        $head = '';
        $body = '';

        foreach ($report['columns'] as $column) {
            $head .= '<th>'.e($column['label']).'</th>';
        }

        foreach ($report['rows'] as $row) {
            $body .= '<tr>';

            foreach ($report['columns'] as $column) {
                $value = $row[$column['key']] ?? '';

                if (is_bool($value)) {
                    $value = $value ? 'Yes' : 'No';
                }

                $body .= '<td>'.e((string) $value).'</td>';
            }

            $body .= '</tr>';
        }

        if ($body === '') {
            $body = '<tr><td colspan="'.count($report['columns']).'">No records found for the selected filters.</td></tr>';
        }

        $totalsRow = '';
        foreach ($report['columns'] as $index => $column) {
            $value = $index === 0 ? 'TOTALS' : ($report['totals'][$column['key']] ?? '');

            if (is_bool($value)) {
                $value = $value ? 'Yes' : 'No';
            }

            $totalsRow .= '<td>'.e((string) $value).'</td>';
        }

        $rowCount = (string) count($report['rows']);
        $columns = e(json_encode(array_map(fn ($c) => $c['label'], $report['columns'])));
        $totalsJson = e(json_encode($report['totals']));

        return <<<HTML
        <!DOCTYPE html>
        <html lang="en">
        <head>
        <meta charset="utf-8">
        <title>{$title}</title>
        <style>
            @page {
                margin: 110pt 40pt 90pt 40pt;
            }
            body {
                font-family: DejaVu Sans, sans-serif;
                font-size: 9pt;
                color: #111827;
                margin: 0;
            }
            .brand-header { border-bottom: 2px solid #0f766e; padding-bottom: 8px; margin-bottom: 14px; }
            .brand-name { font-size: 18pt; font-weight: bold; color: #0f766e; }
            .brand-company { font-size: 9pt; color: #4b5563; margin-top: 2px; }
            h1.report-title { font-size: 13pt; margin: 12px 0 4px 0; }
            .meta { font-size: 8.5pt; color: #4b5563; margin-bottom: 10px; }
            .meta span { margin-right: 14px; }
            table { width: 100%; border-collapse: collapse; }
            thead th {
                background: #0f766e;
                color: #ffffff;
                padding: 5px 4px;
                font-size: 8pt;
                text-align: left;
                border: 1px solid #0b5a54;
            }
            tbody td { padding: 4px; border: 1px solid #d1d5db; font-size: 8pt; }
            tbody tr:nth-child(even) { background: #f3f4f6; }
            table.totals { margin-top: 10px; width: auto; }
            table.totals td { font-weight: bold; background: #ecfdf5; }
            .footer-note { margin-top: 14px; font-size: 7.5pt; color: #6b7280; }
        </style>
        </head>
        <body>
            <div class="brand-header">
                <div class="brand-name">SetuServe</div>
                <div class="brand-company">ScoreCare Solutions OPC Private Limited</div>
            </div>
            <h1 class="report-title">{$title}</h1>
            <div class="meta">
                <span><strong>Period:</strong> {$period}</span>
                <span><strong>Generated:</strong> {$generatedAt}</span>
                <span><strong>Rows:</strong> {$rowCount}</span>
            </div>
            <table>
                <thead><tr>{$head}</tr></thead>
                <tbody>{$body}</tbody>
            </table>
            <table class="totals">
                <tbody><tr>{$totalsRow}</tr></tbody>
            </table>
            <div class="footer-note">
                This report is confidential and generated from the SetuServe platform ledger. Totals: {$totalsJson}. Columns: {$columns}.
            </div>
        </body>
        </html>
        HTML;
    }

    private function periodLabel(ExportReportRequest $request): string
    {
        $from = $request->input('date_from');
        $to = $request->input('date_to');

        if ($from && $to) {
            return $from.' to '.$to;
        }

        if ($from) {
            return 'From '.$from;
        }

        if ($to) {
            return 'Up to '.$to;
        }

        return 'All time';
    }
}
