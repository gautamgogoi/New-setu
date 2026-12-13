<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ChecksPermissions;
use App\Http\Controllers\Controller;
use App\Http\Requests\AssignTicketRequest;
use App\Http\Requests\StoreTicketMessageRequest;
use App\Http\Requests\StoreTicketRequest;
use App\Http\Requests\UpdateTicketRequest;
use App\Models\SupportMessage;
use App\Models\SupportTicket;
use App\Support\AuditLogger;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TicketController extends Controller
{
    use ChecksPermissions;

    /**
     * Allowed status transitions.
     *
     * @var array<string, array<int, string>>
     */
    private const FLOW = [
        'OPEN' => ['ASSIGNED', 'WAITING_FOR_PARTNER'],
        'ASSIGNED' => ['IN_PROGRESS', 'WAITING_FOR_PARTNER', 'RESOLVED'],
        'IN_PROGRESS' => ['WAITING_FOR_PARTNER', 'RESOLVED'],
        'WAITING_FOR_PARTNER' => ['IN_PROGRESS', 'RESOLVED'],
        'RESOLVED' => ['CLOSED', 'IN_PROGRESS'],
        'CLOSED' => [],
    ];

    public function index(Request $request): JsonResponse
    {
        $this->authorize($request, 'tickets.view');

        $query = SupportTicket::query();

        $this->applyScope($request, $query);

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('priority')) {
            $query->where('priority', $request->input('priority'));
        }

        if ($request->filled('category')) {
            $query->where('category', $request->input('category'));
        }

        if ($request->filled('assigned_to')) {
            $query->where('assigned_to', $request->input('assigned_to'));
        }

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('ticket_no', 'like', "%{$search}%")
                    ->orWhere('subject', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        $perPage = (int) ($request->input('per_page') ?: 20);
        $page = $query->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'data' => $page->getCollection(),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'tickets.view');

        $ticket = SupportTicket::find($id);
        if (! $ticket) {
            return response()->json(['message' => 'Ticket not found.'], 404);
        }

        $this->ensureVisible($request, $ticket);

        $messages = SupportMessage::where('support_ticket_id', $ticket->id)->orderBy('id')->get();

        return response()->json([
            'data' => array_merge($ticket->toArray(), [
                'messages' => $messages,
            ]),
        ]);
    }

    public function store(StoreTicketRequest $request): JsonResponse
    {
        $this->authorize($request, 'tickets.create');

        $data = $request->validated();

        $ticket = DB::transaction(function () use ($data, $request) {
            $ticket = new SupportTicket();
            $ticket->ticket_no = $this->generateTicketNo();
            $ticket->fill($data);
            $ticket->priority = $data['priority'] ?? 'normal';
            $ticket->status = 'OPEN';
            $ticket->requester_type = $data['requester_type'] ?? 'partner';
            $ticket->created_by = $request->user()->id;
            $ticket->save();

            AuditLogger::record($request, 'ticket.create', SupportTicket::class, $ticket->id, null, [
                'ticket_no' => $ticket->ticket_no,
                'subject' => $ticket->subject,
                'category' => $ticket->category,
                'priority' => $ticket->priority,
                'status' => $ticket->status,
            ]);

            return $ticket;
        });

        return response()->json(['message' => 'Ticket created.', 'data' => $ticket], 201);
    }

    public function storeMessage(StoreTicketMessageRequest $request, int $id): JsonResponse
    {
        $this->authorize($request, 'tickets.reply');

        $ticket = SupportTicket::find($id);
        if (! $ticket) {
            return response()->json(['message' => 'Ticket not found.'], 404);
        }

        $this->ensureVisible($request, $ticket);

        $message = DB::transaction(function () use ($ticket, $request) {
            $attachment = null;

            if ($request->hasFile('attachment')) {
                $attachment = $request->file('attachment')->store('tickets', 'private');
            }

            $message = new SupportMessage();
            $message->support_ticket_id = $ticket->id;
            $message->body = $request->input('body');
            $message->attachment_path = $attachment;
            $message->created_by = $request->user()->id;
            $message->save();

            AuditLogger::record($request, 'ticket.message', SupportTicket::class, $ticket->id, null, [
                'message_id' => $message->id,
                'has_attachment' => (bool) $attachment,
            ]);

            return $message;
        });

        return response()->json(['message' => 'Message added.', 'data' => $message], 201);
    }

    public function assign(AssignTicketRequest $request, int $id): JsonResponse
    {
        $this->authorize($request, 'tickets.assign');

        $ticket = SupportTicket::find($id);
        if (! $ticket) {
            return response()->json(['message' => 'Ticket not found.'], 404);
        }

        $old = $ticket->only(['assigned_to', 'status']);

        $ticket = DB::transaction(function () use ($ticket, $old, $request) {
            $ticket->assigned_to = $request->input('assigned_to');
            if ($ticket->status === 'OPEN') {
                $ticket->status = 'ASSIGNED';
            }
            $ticket->save();

            AuditLogger::record($request, 'ticket.assign', SupportTicket::class, $ticket->id, $old, [
                'assigned_to' => $ticket->assigned_to,
                'status' => $ticket->status,
            ]);

            return $ticket;
        });

        return response()->json(['message' => 'Ticket assigned.', 'data' => $ticket->fresh()]);
    }

    public function update(UpdateTicketRequest $request, int $id): JsonResponse
    {
        $this->authorize($request, 'tickets.reply');

        $ticket = SupportTicket::find($id);
        if (! $ticket) {
            return response()->json(['message' => 'Ticket not found.'], 404);
        }

        $data = $request->validated();
        $old = $ticket->only(['status', 'priority', 'category']);

        $this->ensureVisible($request, $ticket);

        if (isset($data['status']) && $data['status'] !== $ticket->status) {
            $this->assertTransition($ticket->status, $data['status']);
        }

        $ticket = DB::transaction(function () use ($ticket, $data, $old, $request) {
            if (array_key_exists('priority', $data)) {
                $ticket->priority = $data['priority'];
            }

            if (array_key_exists('category', $data)) {
                $ticket->category = $data['category'];
            }

            if (isset($data['status'])) {
                $ticket->status = $data['status'];
                if ($ticket->status === 'CLOSED') {
                    $ticket->closed_at = now();
                }
            }

            $ticket->save();

            AuditLogger::record($request, 'ticket.update', SupportTicket::class, $ticket->id, $old, [
                'status' => $ticket->status,
                'priority' => $ticket->priority,
                'category' => $ticket->category,
            ]);

            return $ticket;
        });

        return response()->json(['message' => 'Ticket updated.', 'data' => $ticket->fresh()]);
    }

    public function close(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'tickets.reply');

        $ticket = SupportTicket::find($id);
        if (! $ticket) {
            return response()->json(['message' => 'Ticket not found.'], 404);
        }

        $this->ensureVisible($request, $ticket);

        if ($ticket->status === 'CLOSED') {
            return response()->json(['message' => 'Ticket is already closed.', 'data' => $ticket]);
        }

        if ($ticket->status !== 'RESOLVED') {
            return response()->json([
                'message' => 'Invalid status transition.',
                'errors' => ['status' => ['Only RESOLVED tickets can be closed. Current status: '.$ticket->status.'.']],
            ], 422);
        }

        $old = $ticket->only(['status', 'closed_at']);

        $ticket = DB::transaction(function () use ($ticket, $old, $request) {
            $ticket->status = 'CLOSED';
            $ticket->closed_at = now();
            $ticket->save();

            AuditLogger::record($request, 'ticket.close', SupportTicket::class, $ticket->id, $old, [
                'status' => $ticket->status,
                'closed_at' => $ticket->closed_at instanceof \DateTimeInterface ? $ticket->closed_at->format('Y-m-d H:i:s') : $ticket->closed_at,
            ]);

            return $ticket;
        });

        return response()->json(['message' => 'Ticket closed.', 'data' => $ticket->fresh()]);
    }

    private function assertTransition(string $from, string $to): void
    {
        $allowed = self::FLOW[$from] ?? [];

        if (! in_array($to, $allowed, true)) {
            throw new HttpResponseException(response()->json([
                'message' => 'Invalid status transition.',
                'errors' => ['status' => ['Cannot move ticket from '.$from.' to '.$to.'.']],
            ], 422));
        }
    }

    /**
     * Back office staff see every ticket. Everyone else only ever sees the
     * tickets they raised themselves, so a partner can never read another
     * partner's support conversation.
     */
    private function applyScope(Request $request, $query): void
    {
        $user = $request->user();

        if ($user->hasRole('super_admin', 'admin_staff', 'relationship_manager', 'finance_manager')) {
            return;
        }

        $query->where('created_by', $user->id);
    }

    private function ensureVisible(Request $request, SupportTicket $ticket): void
    {
        $user = $request->user();

        if ($user->hasRole('super_admin', 'admin_staff', 'relationship_manager', 'finance_manager')) {
            return;
        }

        abort_unless(
            (int) $ticket->created_by === (int) $user->id,
            403,
            'Forbidden: this ticket belongs to another account.'
        );
    }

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
}
