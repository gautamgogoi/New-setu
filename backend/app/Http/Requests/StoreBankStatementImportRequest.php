<?php

namespace App\Http\Requests;

class StoreBankStatementImportRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'statement' => [
                'required',
                'file',
                'mimes:csv,txt,xls,xlsx,ods',
                'max:10240',
            ],
            'process_now' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'statement.required' => 'Please choose a bank statement file to import.',
            'statement.mimes' => 'The statement must be a CSV, XLS, XLSX or ODS file.',
            'statement.max' => 'The statement file must be 10 MB or smaller.',
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            $file = $this->file('statement');

            if (! $file) {
                return;
            }

            $name = strtolower((string) $file->getClientOriginalName());

            if (! str_ends_with($name, '.csv') && ! preg_match('/\.(xls|xlsx|ods)$/', $name)) {
                $validator->errors()->add('statement', 'The statement must be a CSV, XLS, XLSX or ODS file.');
            }
        });
    }
}
