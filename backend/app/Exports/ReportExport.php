<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithTitle;

class ReportExport implements FromArray, WithHeadings, WithTitle, ShouldAutoSize
{
    /**
     * @param  array<int, array{key:string,label:string}>  $columns
     * @param  array<int, array<string, mixed>>  $rows
     * @param  array<string, mixed>  $totals
     */
    public function __construct(
        private array $columns,
        private array $rows,
        private array $totals,
        private string $title,
    ) {}

    public function headings(): array
    {
        return array_map(fn (array $column) => $column['label'], $this->columns);
    }

    public function array(): array
    {
        $rows = [];

        foreach ($this->rows as $row) {
            $line = [];

            foreach ($this->columns as $column) {
                $value = $row[$column['key']] ?? null;

                if (is_bool($value)) {
                    $value = $value ? 'Yes' : 'No';
                }

                $line[] = $value;
            }

            $rows[] = $line;
        }

        $totals = ['TOTALS'];

        foreach ($this->columns as $index => $column) {
            if ($index === 0) {
                continue;
            }

            $totals[] = $this->totals[$column['key']] ?? '';
        }

        if (count($this->columns) > 0) {
            $rows[] = $totals;
        }

        return $rows;
    }

    public function title(): string
    {
        return $this->title;
    }
}
