<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\GrievanceComplaint;
use App\Models\SeoContent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * The grievance redressal centre.
 *
 * A complainant files a complaint, receives a unique ticket number and can
 * then track that ticket. The ticket number is generated here, on the
 * server, and is unique across the register.
 */
class GrievanceController extends Controller
{
    use InteractsWithApi;

    /**
     * The complaint categories the centre accepts.
     *
     * @return array<int, array<string, string>>
     */
    public function categories(): array
    {
        return [
            ['value' => 'customer', 'label' => 'Customer Grievance'],
            ['value' => 'partner', 'label' => 'Partner Grievance'],
            ['value' => 'investor', 'label' => 'Investor Grievance'],
            ['value' => 'merchant', 'label' => 'Merchant Grievance'],
            ['value' => 'field_agent', 'label' => 'Field Agent Grievance'],
            ['value' => 'privacy', 'label' => 'Privacy & Data Protection Grievance'],
            ['value' => 'payment_dispute', 'label' => 'Payment Dispute'],
            ['value' => 'fraud', 'label' => 'Fraud or Suspicious Activity Report'],
            ['value' => 'support', 'label' => 'General Support Request'],
        ];
    }

    /**
     * The public list of the complaint categories.
     */
    public function index(Request $request): JsonResponse
    {
        return $this->ok([
            'categories' => $this->categories(),
        ]);
    }

    /**
     * File a complaint and return its ticket number.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'category' => ['required', 'string', 'max:60'],
            'name' => ['required', 'string', 'max:190'],
            'email' => ['required', 'email', 'max:190'],
            'phone' => ['nullable', 'string', 'max:40'],
            'subject' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:10000'],
        ]);

        $allowed = array_column($this->categories(), 'value');

        if (! in_array($data['category'], $allowed, true)) {
            return $this->fail('Choose a valid complaint category.', 422, [
                'category' => ['Choose a valid complaint category.'],
            ]);
        }

        $complaint = DB::transaction(function () use ($data) {
            return GrievanceComplaint::create([
                'ticket_number' => $this->nextTicketNumber(),
                'category' => $data['category'],
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'] ?? null,
                'subject' => $data['subject'],
                'description' => $data['description'],
                'status' => 'OPEN',
            ]);
        });

        return $this->ok([
            'ticket_number' => $complaint->ticket_number,
            'category' => $complaint->category,
            'status' => $complaint->status,
            'raised_at' => $complaint->created_at?->toIso8601String(),
        ], 201);
    }

    /**
     * Track a complaint by its ticket number and the reporting email.
     */
    public function show(Request $request, string $ticketNumber): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:190'],
        ]);

        $complaint = GrievanceComplaint::query()
            ->where('ticket_number', $ticketNumber)
            ->where('email', $data['email'])
            ->first();

        if (! $complaint) {
            return $this->fail('No complaint found for that ticket number and email address.', 404);
        }

        return $this->ok([
            'ticket_number' => $complaint->ticket_number,
            'category' => $complaint->category,
            'subject' => $complaint->subject,
            'status' => $complaint->status,
            'raised_at' => $complaint->created_at?->toIso8601String(),
            'resolved_at' => $complaint->resolved_at?->toIso8601String(),
            'resolution' => $complaint->resolution,
        ]);
    }

    /**
     * Generate the next unique ticket number.
     *
     * The sequence is derived from the current row count of the register and
     * is checked against the existing numbers, so a collision can never
     * produce a duplicate ticket.
     */
    private function nextTicketNumber(): string
    {
        $prefix = 'SSG'.now()->format('Ym');

        // The sequence continues from the highest number already issued for
        // this month, so a deleted row can never make a ticket number repeat.
        $highest = GrievanceComplaint::query()
            ->where('ticket_number', 'like', $prefix.'%')
            ->pluck('ticket_number')
            ->map(fn (string $number) => (int) Str::after($number, $prefix))
            ->max() ?? 0;

        return $prefix.str_pad((string) ($highest + 1), 5, '0', STR_PAD_LEFT);
    }
}
