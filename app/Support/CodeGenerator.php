<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CodeGenerator
{
    /**
     * Generate the next sequential business code, e.g. SS-PTR-2026-00001.
     */
    public static function next(string $table, string $column, string $prefix, ?int $year = null): string
    {
        $year = $year ?? (int) date('Y');
        $base = sprintf('%s-%d-', $prefix, $year);

        $max = 0;

        $codes = DB::table($table)->where($column, 'like', $base.'%')->pluck($column);

        foreach ($codes as $code) {
            $suffix = (int) substr((string) $code, strlen($base));

            if ($suffix > $max) {
                $max = $suffix;
            }
        }

        return $base.str_pad((string) ($max + 1), 5, '0', STR_PAD_LEFT);
    }

    /**
     * Build a slug that is unique within the given table/column.
     */
    public static function uniqueSlug(string $table, string $column, string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name);

        if ($base === '') {
            $base = 'item';
        }

        $slug = $base;
        $suffix = 2;

        while (static::slugExists($table, $column, $slug, $ignoreId)) {
            $slug = $base.'-'.$suffix;
            $suffix++;
        }

        return $slug;
    }

    public static function slugExists(string $table, string $column, string $slug, ?int $ignoreId = null): bool
    {
        $query = DB::table($table)->where($column, $slug);

        if ($ignoreId !== null) {
            $query->where('id', '!=', $ignoreId);
        }

        return $query->exists();
    }
}
