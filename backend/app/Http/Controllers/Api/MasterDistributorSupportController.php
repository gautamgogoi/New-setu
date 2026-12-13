<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\Distributor;
use App\Models\MasterDistributor;
use App\Models\Partner;
use App\Models\SupportMessage;
use App\Models\SupportTicket;
use App\Services\MasterDistributorNetwork;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * The support tickets of a Master Distributor's network.
 *
 * A Master Distributor sees the tickets raised by the distributors and retail
 * partners of their own network and can reply to them. The audience is
 * resolved on the server from the Master Distributor record of the signed in
 * user, so a ticket of another network is never reachable.
 */
class MasterDistributorSupportController extends Controller
{
    use InteractsWithApi;

    public function __construct(private readonly MasterDistributorNetwork $network)
    {
    }

    /**
     * The tickets of the network.
     */
    public function index(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $query = SupportTicket::query()->whereIn('created_by', $this->audienceUserIds($master));

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('priority')) {
            $query->where('priority', $request->input('priority'));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));

            $query->where(fn ($q) => $q->where('ticket_no', 'like', '%'.$search.'%')
                ->orWhere('subject', 'like', '%'.$search.'%'));
        }

        $rows = $query->orderByDesc('id')->limit(200)->get();

        return $this->ok($rows->map(fn (SupportTicket $ticket) => $this->present($ticket))->values());
    }

    /**
     * A single ticket of the network, with its conversation.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $master = $this->network->require($request->user());

        $ticket = SupportTicket::where('id', $id)
            ->whereIn('created_by', $this->audienceUserIds($master))
            ->firstOrFail();

        return $this->ok($this->present($ticket, true));
    }

    /**
     * Raise a ticket on behalf of the Master Distributor.
     */
    public function store(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $data = $request->validate([
            'subject' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'category' => ['required', 'string', 'max:60'],
            'priority' => ['nullable', 'in:low,normal,medium,high,urgent'],
        ]);

        $user = $request->user();

        $ticket = DB::transaction(function () use ($data, $user, $master) {
            $ticket = SupportTicket::create([
                'ticket_no' => $this->generateTicketNo(),
                'created_by' => $user->id,
                'requester_type' => 'master_distributor',
                'category' => $data['category'],
                'subject' => $data['subject'],
                'description' => $data['description'] ?? null,
                'priority' => $data['priority'] ?? 'normal',
                'status' => 'OPEN',
            ]);

            if (! empty($data['description'])) {
                SupportMessage::create([
                    'support_ticket_id' => $ticket->id,
                    'created_by' => $user->id,
                    'body' => $data['description'],
                ]);
            }

            return $ticket;
        });

        $this->audit($request, 'master_distributor.support_ticket.create', SupportTicket::class, $ticket->id, 'Support ticket '.$ticket->ticket_no.' raised', [], []);

        return $this->ok($this->present($ticket, true), 201);
    }

    /**
     * Reply on a ticket of the network.
     */
    public function reply(Request $request, int $id): JsonResponse
    {
        $master = $this->network->require($request->user());

        $ticket = SupportTicket::where('id', $id)
            ->whereIn('created_by', $this->audienceUserIds($master))
            ->firstOrFail();

        $data = $request->validate([
            'body' => ['required', 'string', 'max:5000'],
        ]);

        $message = DB::transaction(function () use ($ticket, $data, $request) {
            $message = SupportMessage::create([
                'support_ticket_id' => $ticket->id,
                'created_by' => $request->user()?->id,
                'body' => $data['body'],
            ]);

            // A ticket that was waiting for the partner is picked up again.
            if ($ticket->status === 'WAITING_FOR_PARTNER') {
                $ticket->forceFill(['status' => 'IN_PROGRESS'])->save();
            }

            return $message;
        });

        return $this->ok([
            'message' => [
                'id' => $message->id,
                'body' => $message->body,
                'created_by' => $message->created_by,
                'created_at' => $message->created_at?->toIso8601String(),
            ],
            'ticket' => $this->present($ticket->fresh(), true),
        ], 201);
    }

    /**
     * The user ids whose tickets this Master Distributor may read.
     *
     * The set is the Master Distributor themselves plus the accounts of the
     * distributors and retail partners inside their network.
     *
     * @return array<int, int>
     */
    private function audienceUserIds(MasterDistributor $master): array
    {
        $ids = collect([$master->user_id]);

        $distributorUserIds = Distributor::where('master_distributor_id', $master->id)
            ->whereNotNull('user_id')
            ->pluck('user_id');

        $partnerUserIds = $this->network->allPartners($master->id)
            ->whereNotNull('user_id')
            ->pluck('user_id');

        return $ids
            ->merge($distributorUserIds)
            ->merge($partnerUserIds)
            ->map(fn ($id) => (int) $id)
            ->filter(fn ($id) => $id > 0)
            ->unique()
            ->values()
            ->all();
    }

    /**
     * A unique ticket number.
     */
    private function generateTicketNo(): string
    {
        $year = now()->year;
        $prefix = 'SS-TKT-'.$year.'-';

        do {
            $sequence = SupportTicket::where('ticket_no', 'like', $prefix.'%')->count() + 1;
            $ticketNo = $prefix.str_pad((string) $sequence, 5, '0', STR_PAD_LEFT);
        } while (SupportTicket::where('ticket_no', $ticketNo)->exists());

        return $ticketNo;
    }

    /**
     * @return array<string, mixed>
     */
    private function present(SupportTicket $ticket, bool $detailed = false): array
    {
        $data = [
            'id' => $ticket->id,
            'ticket_no' => $ticket->ticket_no,
            'subject' => $ticket->subject,
            'description' => $ticket->description,
            'category' => $ticket->category,
            'priority' => $ticket->priority,
            'status' => $ticket->status,
            'requester_type' => $ticket->requester_type,
            'created_at' => $ticket->created_at?->toIso8601String(),
            'updated_at' => $ticket->updated_at?->toIso8601String(),
        ];

        if ($detailed) {
            $data['messages'] = $ticket->messages()->orderBy('id')->get()->map(fn (SupportMessage $message) => [
                'id' => $message->id,
                'body' => $message->body,
                'created_by' => $message->created_by,
                'created_at' => $message->created_at?->toIso8601String(),
            ])->all();
        }

        return $data;
    }
}
