<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithApi;
use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\AnnouncementRecipient;
use App\Models\Distributor;
use App\Models\Partner;
use App\Services\MasterDistributorNetwork;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * The Master Distributor's announcements to the network.
 *
 * An announcement is only ever delivered inside the Master Distributor's own
 * network, and the recipients are resolved on the server so an audience can
 * never reach outside it.
 */
class MasterDistributorAnnouncementController extends Controller
{
    use InteractsWithApi;

    public function __construct(private readonly MasterDistributorNetwork $network)
    {
    }

    /**
     * The announcements the Master Distributor has sent.
     */
    public function index(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $rows = Announcement::where('master_distributor_id', $master->id)
            ->withCount('recipients')
            ->orderByDesc('id')
            ->limit(100)
            ->get();

        return $this->ok($rows->map(fn (Announcement $announcement) => [
            'id' => $announcement->id,
            'title' => $announcement->title,
            'body' => $announcement->body,
            'channel' => $announcement->channel,
            'audience' => $announcement->audience,
            'recipients_count' => $announcement->recipients_count,
            'published_at' => $announcement->published_at?->toIso8601String(),
            'created_at' => $announcement->created_at?->toIso8601String(),
        ])->values());
    }

    /**
     * The announcements addressed to the Master Distributor's network members.
     *
     * A Master Distributor reads what reached their own network, never what
     * another Master Distributor sent.
     */
    public function inbox(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $recipientIds = $this->network->allPartners($master->id)->pluck('id')->merge(
            $this->network->distributors($master->id)->pluck('id')
        )->map(fn ($id) => (int) $id)->unique()->values();

        $rows = AnnouncementRecipient::where('recipient_type', 'partner')
            ->whereIn('recipient_id', $recipientIds->all())
            ->with('announcement')
            ->orderByDesc('id')
            ->limit(100)
            ->get();

        return $this->ok($rows->map(fn (AnnouncementRecipient $recipient) => [
            'id' => $recipient->id,
            'announcement_id' => $recipient->announcement_id,
            'title' => $recipient->announcement?->title,
            'body' => $recipient->announcement?->body,
            'channel' => $recipient->announcement?->channel,
            'published_at' => $recipient->announcement?->published_at?->toIso8601String(),
            'read_at' => $recipient->read_at?->toIso8601String(),
        ])->values());
    }

    /**
     * Send an announcement to the network.
     */
    public function store(Request $request): JsonResponse
    {
        $master = $this->network->require($request->user());

        $data = $request->validate([
            'title' => ['required', 'string', 'max:190'],
            'body' => ['required', 'string', 'max:5000'],
            'channel' => ['nullable', 'in:in_app'],
            'audience' => ['required', 'in:all,distributors,direct_retailers,distributors_and_retailers'],
        ]);

        $announcement = DB::transaction(function () use ($data, $master, $request) {
            $announcement = Announcement::create([
                'title' => $data['title'],
                'body' => $data['body'],
                'channel' => $data['channel'] ?? 'in_app',
                'audience' => $data['audience'],
                'master_distributor_id' => $master->id,
                'sent_by' => $request->user()?->id,
                'published_at' => now(),
            ]);

            foreach ($this->recipients($master->id, $data['audience']) as $type => $ids) {
                foreach ($ids as $id) {
                    AnnouncementRecipient::firstOrCreate([
                        'announcement_id' => $announcement->id,
                        'recipient_type' => $type,
                        'recipient_id' => $id,
                    ]);
                }
            }

            $this->audit($request, 'master_distributor.announcement.send', Announcement::class, $announcement->id, 'Announcement sent: '.$announcement->title, [], []);

            return $announcement;
        });

        return $this->ok([
            'id' => $announcement->id,
            'title' => $announcement->title,
            'audience' => $announcement->audience,
            'recipients_count' => AnnouncementRecipient::where('announcement_id', $announcement->id)->count(),
            'published_at' => $announcement->published_at?->toIso8601String(),
        ], 201);
    }

    /**
     * The recipients of an audience inside the Master Distributor's network.
     *
     * @return array<string, array<int, int>>
     */
    private function recipients(int $masterId, string $audience): array
    {
        $distributorIds = $this->network->distributors($masterId)->pluck('id')->map(fn ($id) => (int) $id)->values()->all();
        $directPartnerIds = $this->network->directPartners($masterId)->pluck('id')->map(fn ($id) => (int) $id)->values()->all();

        return match ($audience) {
            'distributors' => ['distributor' => $distributorIds],
            'direct_retailers' => ['partner' => $directPartnerIds],
            'distributors_and_retailers' => ['distributor' => $distributorIds, 'partner' => $directPartnerIds],
            default => ['distributor' => $distributorIds, 'partner' => $directPartnerIds],
        };
    }
}
