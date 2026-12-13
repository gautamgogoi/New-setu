<?php

namespace App\Services;

use App\Models\BankStatementImport;
use App\Models\BankStatementTransaction;
use App\Models\Notification;
use App\Models\Partner;
use App\Models\PaymentAuditLog;
use App\Models\PaymentOrder;
use App\Models\PaymentReconciliationLog;
use App\Models\PaymentTransaction;
use App\Models\Wallet;
use App\Support\PaymentSettings;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Maatwebsite\Excel\Facades\Excel;
use RuntimeException;

class PaymentReconciliationService
{
    public const SOURCE_BANK_STATEMENT = 'bank_statement';

    public const SOURCE_NOTIFICATION_FEED = 'notification_feed';

    public const SOURCE_CUSTOMER_UTR = 'customer_utr';

    public function __construct(private readonly WalletService $walletService) {}

    /*
    |--------------------------------------------------------------------------
    | Method A — automatic transaction reconciliation (statement import)
    |--------------------------------------------------------------------------
    */

    /**
     * Parse an uploaded statement file and persist every credit row.
     *
     * @return array{imported:int, duplicates:int, unmatched:int, matched:int, skipped:int}
     */
    public function importStatement(BankStatementImport $import): array
    {
        $path = Storage::disk('private')->path($import->file_path);

        if (! is_file($path)) {
            throw new RuntimeException('The uploaded statement file could not be read.');
        }

        $rows = $this->parseStatement($path, $import->file_name);

        $import->forceFill([
            'status' => 'processing',
            'total_rows' => count($rows),
        ])->save();

        $imported = 0;
        $duplicates = 0;
        $skipped = 0;

        foreach ($rows as $index => $row) {
            $utr = trim((string) ($row['utr'] ?? ''));

            if ($utr === '') {
                $utr = 'NOREF-'.substr(sha1($import->import_no.'|'.$index.'|'.json_encode($row)), 0, 24);
            }

            $exists = BankStatementTransaction::where('utr', $utr)->exists();

            if ($exists) {
                $duplicates++;

                $this->log('import', 'duplicate', 'UTR '.$utr.' was already present in an earlier statement.', [
                    'import_id' => $import->id,
                    'utr' => $utr,
                ]);

                continue;
            }

            BankStatementTransaction::create([
                'bank_statement_import_id' => $import->id,
                'utr' => $utr,
                'transaction_date' => $row['date'],
                'value_date' => $row['value_date'],
                'amount' => $row['amount'],
                'direction' => $row['direction'],
                'description' => $row['description'],
                'reference_no' => $row['reference_no'],
                'payer_name' => $row['payer_name'],
                'payer_account' => $row['payer_account'],
                'bank_name' => $row['bank_name'],
                'raw_row' => $row['raw'],
                'status' => $row['direction'] === 'credit' ? 'unmatched' : 'ignored',
            ]);

            $imported++;
        }

        $result = $this->reconcile();

        $import->forceFill([
            'status' => 'completed',
            'imported_rows' => $imported,
            'duplicate_rows' => $duplicates,
            'matched_rows' => $result['matched'],
            'unmatched_rows' => $result['unmatched'],
            'processed_at' => now(),
        ])->save();

        return [
            'imported' => $imported,
            'duplicates' => $duplicates,
            'unmatched' => $result['unmatched'],
            'matched' => $result['matched'],
            'skipped' => $skipped,
        ];
    }

    /**
     * Parse a CSV / XLSX statement into normalised rows.
     *
     * @return array<int, array<string, mixed>>
     */
    public function parseStatement(string $absolutePath, string $originalName): array
    {
        $extension = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));

        $raw = match ($extension) {
            'xlsx', 'xls', 'ods' => $this->readSpreadsheet($absolutePath),
            default => $this->readDelimited($absolutePath),
        };

        if ($raw === []) {
            return [];
        }

        $header = $this->detectHeader($raw);
        $rows = [];

        foreach (array_slice($raw, $header['index']) as $line) {
            if (! is_array($line)) {
                continue;
            }

            $values = array_values($line);
            $cells = [];

            foreach ($header['map'] as $key => $position) {
                $cells[$key] = isset($values[$position]) ? trim((string) $values[$position]) : '';
            }

            $amount = $this->parseAmount($cells['amount'] ?? null);
            $debit = $this->parseAmount($cells['debit'] ?? null);
            $credit = $this->parseAmount($cells['credit'] ?? null);
            $direction = $this->resolveDirection($cells['type'] ?? '', $cells['debit_indicator'] ?? '');

            if ($amount === null) {
                $amount = $direction === 'debit' ? $debit : $credit;
            }

            if ($amount === null) {
                continue;
            }

            if ($direction === 'credit' && $amount !== null && bccomp($amount, '0', 2) < 0) {
                $direction = 'debit';
                $amount = number_format(abs((float) $amount), 2, '.', '');
            }

            $description = $cells['description'] ?? '';
            $utr = $cells['utr'] ?? '';
            $reference = $this->extractReference($description);

            if ($reference === null && $utr !== '') {
                $reference = $this->extractReference($utr);
            }

            $date = $this->parseDate($cells['date'] ?? null);

            $rows[] = [
                'date' => $date,
                'value_date' => $this->parseDate($cells['value_date'] ?? null),
                'amount' => $direction === 'debit' ? number_format(abs((float) $amount), 2, '.', '') : $amount,
                'direction' => $direction,
                'description' => $description !== '' ? $description : null,
                'reference_no' => $reference,
                'utr' => $utr,
                'payer_name' => ($cells['payer_name'] ?? '') !== '' ? $cells['payer_name'] : null,
                'payer_account' => ($cells['payer_account'] ?? '') !== '' ? $cells['payer_account'] : null,
                'bank_name' => ($cells['bank_name'] ?? '') !== '' ? $cells['bank_name'] : null,
                'raw' => $values,
            ];
        }

        return $rows;
    }

    /**
     * Match every unmatched credit row against open payment orders.
     *
     * @return array{matched:int, unmatched:int, duplicates:int, expired:int}
     */
    public function reconcile(?int $limit = null): array
    {
        $summary = ['matched' => 0, 'unmatched' => 0, 'duplicates' => 0, 'expired' => 0];

        $query = BankStatementTransaction::where('direction', 'credit')
            ->whereIn('status', ['unmatched', 'duplicate'])
            ->orderBy('id');

        if ($limit) {
            $query->limit($limit);
        }

        foreach ($query->get() as $statement) {
            $match = $this->matchOrder($statement);

            if ($match === null) {
                if ($statement->status !== 'duplicate') {
                    $statement->forceFill([
                        'status' => 'unmatched',
                        'failure_reason' => 'No open payment order matched this transaction.',
                    ])->save();
                }

                $summary['unmatched']++;

                continue;
            }

            [$order, $method] = $match;

            $result = $this->confirmPayment($order, $statement, $method, self::SOURCE_BANK_STATEMENT);

            match ($result['status']) {
                'paid' => $summary['matched']++,
                'duplicate' => $summary['duplicates']++,
                default => $summary['unmatched']++,
            };
        }

        return $summary;
    }

    /**
     * Independently verify a transaction and settle the order.
     *
     * Only a verified bank statement row (or an authorized notification feed row)
     * may reach this method. A customer supplied UTR never calls it directly.
     *
     * @return array{status:string, message:string, transaction:?PaymentTransaction}
     */
    public function confirmPayment(
        PaymentOrder $order,
        BankStatementTransaction $statement,
        string $method,
        string $source = self::SOURCE_BANK_STATEMENT,
        ?int $actorId = null,
        string $actorType = 'system',
    ): array {
        return DB::transaction(function () use ($order, $statement, $method, $source, $actorId, $actorType) {
            $locked = PaymentOrder::where('id', $order->id)->lockForUpdate()->first();

            if (! $locked) {
                throw new RuntimeException('Payment order not found.');
            }

            if ($locked->status === PaymentOrder::STATUS_PAID) {
                $statement->forceFill([
                    'status' => 'duplicate',
                    'failure_reason' => 'This order was already settled by another transaction.',
                ])->save();

                $this->log('verify', 'duplicate', 'Transaction '.$statement->utr.' arrived for an already paid order.', [
                    'payment_order_id' => $locked->id,
                    'bank_statement_transaction_id' => $statement->id,
                ], $actorId, $actorType);

                return ['status' => 'duplicate', 'message' => 'This order was already settled.', 'transaction' => null];
            }

            if (bccomp((string) $locked->amount, (string) $statement->amount, 2) !== 0) {
                $locked->forceFill([
                    'status' => PaymentOrder::STATUS_UNMATCHED,
                ])->save();

                $statement->forceFill([
                    'status' => 'unmatched',
                    'failure_reason' => 'Amount mismatch. Expected '.$locked->amount.' received '.$statement->amount.'.',
                ])->save();

                $this->log('verify', 'failed', 'Amount mismatch for order '.$locked->order_no.'.', [
                    'payment_order_id' => $locked->id,
                    'bank_statement_transaction_id' => $statement->id,
                    'expected_amount' => (string) $locked->amount,
                    'received_amount' => (string) $statement->amount,
                ], $actorId, $actorType);

                return ['status' => 'mismatch', 'message' => 'The transaction amount does not match the order.', 'transaction' => null];
            }

            $duplicateUtr = PaymentOrder::where('utr', $statement->utr)
                ->where('id', '!=', $locked->id)
                ->where('status', PaymentOrder::STATUS_PAID)
                ->exists();

            if ($duplicateUtr) {
                $statement->forceFill([
                    'status' => 'duplicate',
                    'failure_reason' => 'This UTR has already been used to settle another order.',
                ])->save();

                $this->log('verify', 'duplicate', 'UTR '.$statement->utr.' was already used for another order.', [
                    'payment_order_id' => $locked->id,
                    'bank_statement_transaction_id' => $statement->id,
                ], $actorId, $actorType);

                return ['status' => 'duplicate', 'message' => 'This UTR was already used for another order.', 'transaction' => null];
            }

            $existing = PaymentTransaction::where('payment_order_id', $locked->id)
                ->where('status', 'captured')
                ->first();

            if ($existing) {
                $statement->forceFill([
                    'status' => 'duplicate',
                    'failure_reason' => 'A captured transaction already exists for this order.',
                ])->save();

                return ['status' => 'duplicate', 'message' => 'This order was already settled.', 'transaction' => $existing];
            }

            $receiptNo = $this->receiptNumber($locked);

            $transaction = PaymentTransaction::create([
                'payment_order_id' => $locked->id,
                'transaction_no' => 'SS-UPI-TX-'.$locked->order_no,
                'gateway_payment_id' => $statement->utr,
                'amount' => $statement->amount,
                'method' => 'upi_qr',
                'payment_method' => 'upi_qr',
                'status' => 'captured',
                'is_idempotent_processed' => true,
                'bank_statement_transaction_id' => (string) $statement->id,
                'utr' => $statement->utr,
                'verified_source' => $source,
                'verified_at' => now(),
                'receipt_no' => $receiptNo,
                'reconciliation_status' => 'matched',
            ]);

            $walletTransaction = null;

            if ($locked->wallet_id) {
                $wallet = Wallet::find($locked->wallet_id);

                if ($wallet) {
                    $type = $locked->purpose === 'wallet_recharge' ? 'upi_qr_recharge' : 'upi_qr_payment';

                    $walletTransaction = $this->walletService->credit(
                        $wallet,
                        (string) $locked->amount,
                        $type,
                        'payment_order',
                        $locked->id,
                        'UPI QR collection '.$locked->order_no.' (UTR '.$statement->utr.')',
                        $actorId,
                        'SS-UPI-'.$locked->order_no,
                    );
                }
            }

            $locked->forceFill([
                'status' => PaymentOrder::STATUS_PAID,
                'paid_at' => now(),
                'verified_at' => now(),
                'utr' => $statement->utr,
                'receipt_no' => $receiptNo,
                'gateway_order_id' => $statement->utr,
            ])->save();

            $statement->forceFill([
                'status' => 'matched',
                'matched_payment_order_id' => $locked->id,
                'matched_payment_transaction_id' => $transaction->id,
                'match_method' => $method,
                'matched_at' => now(),
                'failure_reason' => null,
            ])->save();

            $this->log('verify', 'success', 'Transaction '.$statement->utr.' verified against order '.$locked->order_no.'.', [
                'payment_order_id' => $locked->id,
                'payment_transaction_id' => $transaction->id,
                'bank_statement_transaction_id' => $statement->id,
                'match_method' => $method,
                'verified_source' => $source,
                'amount' => (string) $locked->amount,
                'utr' => $statement->utr,
            ], $actorId, $actorType);

            $this->audit('payment.verify', $locked->id, [
                'order_no' => $locked->order_no,
                'utr' => $statement->utr,
                'amount' => (string) $locked->amount,
                'receipt_no' => $receiptNo,
                'wallet_transaction_no' => $walletTransaction?->transaction_no,
                'verified_source' => $source,
            ], $actorId);

            $this->notifyPaid($locked, $statement, $receiptNo);

            return ['status' => 'paid', 'message' => 'Payment verified and wallet credited.', 'transaction' => $transaction];
        });
    }

    /*
    |--------------------------------------------------------------------------
    | Method C — customer supplied UTR
    |--------------------------------------------------------------------------
    */

    /**
     * Record a UTR submitted by the customer. The order stays PENDING until the
     * UTR is independently confirmed against an imported bank statement row.
     *
     * @return array{status:string, message:string, matched:bool}
     */
    public function submitCustomerUtr(PaymentOrder $order, string $utr): array
    {
        $utr = strtoupper(trim($utr));

        if ($order->status === PaymentOrder::STATUS_PAID) {
            return ['status' => 'paid', 'message' => 'This order is already paid.', 'matched' => true];
        }

        $statement = BankStatementTransaction::where('utr', $utr)->first();

        $order->forceFill([
            'utr' => $utr,
            'status' => PaymentOrder::STATUS_PENDING,
        ])->save();

        if ($statement) {
            $result = $this->confirmPayment($order, $statement, 'customer_utr', self::SOURCE_CUSTOMER_UTR);

            if ($result['status'] === 'paid') {
                return ['status' => 'paid', 'message' => 'Payment verified against the imported bank statement.', 'matched' => true];
            }

            return [
                'status' => 'pending',
                'message' => 'The UTR was found but could not be settled yet. Our team will review it.',
                'matched' => false,
            ];
        }

        $this->log('utr_submitted', 'pending', 'Customer submitted UTR '.$utr.'. Awaiting independent verification.', [
            'payment_order_id' => $order->id,
            'utr' => $utr,
        ], null, 'customer');

        return [
            'status' => 'pending',
            'message' => 'UTR recorded. It will be confirmed once the bank credit appears in our statement.',
            'matched' => false,
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Method B — authorized transaction notification feed
    |--------------------------------------------------------------------------
    */

    /**
     * Handle a transaction notification pushed by an authorized feed.
     *
     * @param  array<string, mixed>  $payload
     * @return array{status:string, message:string}
     */
    public function handleNotificationFeed(array $payload, string $provider = 'bank_feed'): array
    {
        $utr = strtoupper(trim((string) ($payload['utr'] ?? $payload['reference'] ?? $payload['txn_id'] ?? '')));
        $amount = $this->parseAmount((string) ($payload['amount'] ?? ''));
        $reference = $this->extractReference((string) ($payload['description'] ?? $payload['narration'] ?? ''));
        $date = $this->parseDate((string) ($payload['date'] ?? $payload['transaction_date'] ?? ''));

        if ($utr === '' || $amount === null) {
            return ['status' => 'rejected', 'message' => 'The notification is missing a transaction reference or amount.'];
        }

        $statement = BankStatementTransaction::where('utr', $utr)->first();

        if ($statement) {
            if ($statement->status === 'matched') {
                return ['status' => 'duplicate', 'message' => 'This transaction was already processed.'];
            }
        } else {
            $statement = BankStatementTransaction::create([
                'utr' => $utr,
                'transaction_date' => $date,
                'value_date' => $date,
                'amount' => $amount,
                'direction' => 'credit',
                'description' => $payload['description'] ?? null,
                'reference_no' => $reference,
                'payer_name' => $payload['name'] ?? $payload['payer_name'] ?? null,
                'bank_name' => $provider,
                'raw_row' => $payload,
                'status' => 'unmatched',
            ]);
        }

        $order = null;
        $method = 'notification_feed';

        if ($reference) {
            $order = PaymentOrder::where('upi_reference_no', $reference)->orWhere('order_no', $reference)->first();
            $method = 'reference';
        }

        if (! $order) {
            $order = $this->findOrderByAmount($amount, $statement);
            $method = $order ? 'amount_window' : 'notification_feed';
        }

        if (! $order) {
            $statement->forceFill([
                'status' => 'unmatched',
                'failure_reason' => 'No open payment order matched this notification.',
            ])->save();

            $this->log('notification', 'unmatched', 'Authorized notification '.$utr.' did not match any open order.', [
                'bank_statement_transaction_id' => $statement->id,
                'utr' => $utr,
            ]);

            return ['status' => 'unmatched', 'message' => 'No open order matched this transaction.'];
        }

        $result = $this->confirmPayment($order, $statement, $method, self::SOURCE_NOTIFICATION_FEED);

        return ['status' => $result['status'], 'message' => $result['message']];
    }

    /*
    |--------------------------------------------------------------------------
    | Helpers
    |--------------------------------------------------------------------------
    */

    /**
     * @return array{0:?PaymentOrder,1:?string}|null
     */
    private function matchOrder(BankStatementTransaction $statement): ?array
    {
        $reference = $statement->reference_no;

        if ($reference) {
            $order = PaymentOrder::where('upi_reference_no', $reference)
                ->orWhere('order_no', $reference)
                ->first();

            if ($order) {
                return [$order, 'reference'];
            }
        }

        return $this->findOrderByAmount((string) $statement->amount, $statement) !== null
            ? [$this->findOrderByAmount((string) $statement->amount, $statement), 'amount_window']
            : null;
    }

    private function findOrderByAmount(string $amount, BankStatementTransaction $statement): ?PaymentOrder
    {
        $window = (int) PaymentSettings::get('upi.reconciliation_window_days', 7);

        $candidates = PaymentOrder::whereIn('status', [
            PaymentOrder::STATUS_CREATED,
            PaymentOrder::STATUS_PENDING,
            PaymentOrder::STATUS_VERIFYING,
            PaymentOrder::STATUS_UNMATCHED,
        ])
            ->where('payment_method', 'upi_qr')
            ->where('amount', $amount)
            ->where('created_at', '>=', now()->subDays(max($window, 1)))
            ->orderBy('id')
            ->get();

        if ($candidates->count() === 1) {
            return $candidates->first();
        }

        if ($candidates->count() > 1) {
            $statement->forceFill([
                'failure_reason' => 'Multiple open orders share this amount; manual review required.',
            ])->save();
        }

        return null;
    }

    private function receiptNumber(PaymentOrder $order): string
    {
        return 'SSRCPT'.now()->format('Ymd').str_pad((string) $order->id, 6, '0', STR_PAD_LEFT);
    }

    private function notifyPaid(PaymentOrder $order, BankStatementTransaction $statement, string $receiptNo): void
    {
        $partner = $order->partner_id ? Partner::find($order->partner_id) : null;

        Notification::create([
            'template_key' => 'payment.paid',
            'channel' => 'in_app',
            'user_id' => $partner?->user_id,
            'notifiable_type' => 'payment_order',
            'notifiable_id' => $order->id,
            'subject' => 'Payment received: '.$order->order_no,
            'body' => 'We received ₹'.number_format((float) $order->amount, 2).' for '.$order->order_no.'. UTR '.$statement->utr.'. Receipt '.$receiptNo.'.',
            'data' => [
                'order_no' => $order->order_no,
                'amount' => (string) $order->amount,
                'utr' => $statement->utr,
                'receipt_no' => $receiptNo,
            ],
            'status' => 'sent',
            'attempts' => 1,
            'sent_at' => now(),
        ]);
    }

    private function log(string $action, string $status, string $message, array $meta = [], ?int $actorId = null, string $actorType = 'system'): void
    {
        PaymentReconciliationLog::create([
            'payment_order_id' => $meta['payment_order_id'] ?? null,
            'bank_statement_transaction_id' => $meta['bank_statement_transaction_id'] ?? null,
            'payment_transaction_id' => $meta['payment_transaction_id'] ?? null,
            'action' => $action,
            'status' => $status,
            'message' => $message,
            'meta' => $meta ?: null,
            'actor_type' => $actorType,
            'actor_id' => $actorId,
        ]);
    }

    private function audit(string $action, int $subjectId, array $values, ?int $userId = null): void
    {
        PaymentAuditLog::create([
            'user_id' => $userId,
            'action' => $action,
            'subject_type' => 'payment_order',
            'subject_id' => $subjectId,
            'description' => $action,
            'new_values' => $values,
        ]);
    }

    private function extractReference(string $text): ?string
    {
        if (preg_match('/SSPAY\d{12}/i', $text, $matches)) {
            return strtoupper($matches[0]);
        }

        if (preg_match('/SS-UPI-\d{6,}/i', $text, $matches)) {
            return strtoupper($matches[0]);
        }

        return null;
    }

    /**
     * @return array<string, int>
     */
    private function detectHeader(array $raw): array
    {
        $candidates = [
            'date' => ['date', 'txndate', 'transactiondate', 'valuedate', 'datetimestamp', 'postingdate', 'dt', 'transactiondatetime'],
            'amount' => ['amount', 'txnamount', 'transactionamount', 'amountinr', 'amt', 'value'],
            'debit' => ['debit', 'debitamount', 'withdrawal', 'withdrawalamount', 'dr'],
            'credit' => ['credit', 'creditamount', 'deposit', 'depositamount', 'cr'],
            'type' => ['type', 'txntype', 'transactiontype', 'drcr', 'direction', 'debitcredit', 'drcrindicator', 'txncategory'],
            'utr' => ['utr', 'utrno', 'utrnumber', 'refno', 'referenceno', 'reference', 'referenceid', 'txnid', 'transactionid', 'rrn', 'bankreference', 'txnref', 'utrno1'],
            'description' => ['description', 'narration', 'remarks', 'remark', 'details', 'particulars', 'paymentdetails', 'notes', 'memo', 'narrative', 'txndescription'],
            'payer_name' => ['name', 'payername', 'remittername', 'customername', 'sender', 'sendername', 'beneficiaryname', 'partyname', 'from'],
            'payer_account' => ['accountno', 'accountnumber', 'acno', 'senderaccount', 'fromaccount', 'payeeaccount'],
            'bank_name' => ['bank', 'bankname', 'issuer', 'issuingbank'],
        ];

        $best = ['index' => 0, 'map' => []];

        foreach (array_slice($raw, 0, 5) as $index => $line) {
            if (! is_array($line)) {
                continue;
            }

            $map = [];

            foreach ($line as $position => $value) {
                $normalised = preg_replace('/[^a-z0-9]/', '', strtolower(trim((string) $value)));

                if ($normalised === '') {
                    continue;
                }

                foreach ($candidates as $key => $aliases) {
                    if (in_array($normalised, $aliases, true)) {
                        $map[$key] = $position;
                        break;
                    }
                }
            }

            if (count($map) > count($best['map'])) {
                $best = ['index' => $index, 'map' => $map];
            }
        }

        if ($best['map'] === []) {
            return ['index' => 0, 'map' => [
                'date' => 0,
                'description' => 1,
                'utr' => 2,
                'amount' => 3,
            ]];
        }

        return $best;
    }

    /**
     * @return array<int, array<int, string>>
     */
    private function readDelimited(string $absolutePath): array
    {
        $handle = fopen($absolutePath, 'r');

        if ($handle === false) {
            return [];
        }

        $first = fgets($handle);
        rewind($handle);

        $delimiter = $this->detectDelimiter((string) $first);

        $rows = [];

        while (($line = fgetcsv($handle, 0, $delimiter)) !== false) {
            if ($line === [null] || $line === []) {
                continue;
            }

            $rows[] = array_map(fn ($value) => is_null($value) ? '' : (string) $value, $line);
        }

        fclose($handle);

        return $rows;
    }

    /**
     * @return array<int, array<int, string>>
     */
    private function readSpreadsheet(string $absolutePath): array
    {
        $rows = Excel::toArray($absolutePath, null, null, false);

        return array_map(fn ($row) => array_map(fn ($value) => is_null($value) ? '' : (string) $value, (array) $row), $rows);
    }

    private function detectDelimiter(string $firstLine): string
    {
        $counts = [
            ',' => substr_count($firstLine, ','),
            ';' => substr_count($firstLine, ';'),
            "\t" => substr_count($firstLine, "\t"),
            '|' => substr_count($firstLine, '|'),
        ];

        arsort($counts);

        $best = array_key_first($counts);

        return $counts[$best] > 0 ? $best : ',';
    }

    private function parseAmount(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $cleaned = trim($value);

        if ($cleaned === '') {
            return null;
        }

        $direction = 'credit';

        if (preg_match('/\bDR\b/i', $cleaned)) {
            $direction = 'debit';
        }

        if (preg_match('/\bCR\b/i', $cleaned)) {
            $direction = 'credit';
        }

        $negative = false;

        if (preg_match('/^\((.*)\)$/', $cleaned, $matches)) {
            $negative = true;
            $cleaned = $matches[1];
        }

        $cleaned = preg_replace('/[^0-9.\-]/', '', $cleaned) ?? '';

        if ($cleaned === '' || $cleaned === '-' || $cleaned === '.') {
            return null;
        }

        $number = (float) $cleaned;

        if ($negative) {
            $number = -abs($number);
        }

        if ($direction === 'debit' && $number > 0) {
            $number = -$number;
        }

        return number_format($number, 2, '.', '');
    }

    private function resolveDirection(string $type, string $indicator): string
    {
        $text = strtolower(trim($type.' '.$indicator));

        if ($text === '') {
            return 'credit';
        }

        foreach (['debit', 'dr', 'outward', 'withdrawal', 'paid out', 'sent'] as $needle) {
            if (str_contains($text, $needle)) {
                return 'debit';
            }
        }

        return 'credit';
    }

    private function parseDate(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $cleaned = trim($value);

        if ($cleaned === '') {
            return null;
        }

        $formats = [
            'Y-m-d H:i:s',
            'Y-m-d H:i',
            'Y-m-d',
            'd-m-Y H:i:s',
            'd-m-Y',
            'd/m/Y H:i:s',
            'd/m/Y',
            'd-M-Y H:i:s',
            'd-M-Y',
            'Y/m/d',
            'd.m.Y',
            'Ymd',
        ];

        foreach ($formats as $format) {
            $date = \DateTimeImmutable::createFromFormat($format, $cleaned);

            if ($date instanceof \DateTimeImmutable && $date->format($format) === $cleaned) {
                return $date->format('Y-m-d');
            }
        }

        $timestamp = strtotime($cleaned);

        return $timestamp === false ? null : date('Y-m-d', $timestamp);
    }
}
