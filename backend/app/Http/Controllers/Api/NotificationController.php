<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ChecksPermissions;
use App\Http\Controllers\Controller;
use App\Http\Requests\MarkNotificationsReadRequest;
use App\Http\Requests\SendNotificationRequest;
use App\Models\Notification;
use App\Models\NotificationTemplate;
use App\Models\User;
use App\Services\HostingerMailService;
use App\Support\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class NotificationController extends Controller
{
    use ChecksPermissions;

    public function __construct(private readonly HostingerMailService $hostingerMail) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize($request, 'notifications.view');

        $user = $request->user();

        $query = Notification::query()->where('user_id', $user->id);

        if ($request->filled('channel')) {
            $query->where('channel', $request->input('channel'));
        }

        if ($request->filled('template_key')) {
            $query->where('template_key', $request->input('template_key'));
        }

        if ($request->boolean('unread')) {
            $query->whereNull('data->read_at');
        }

        if ($request->boolean('read')) {
            $query->whereNotNull('data->read_at');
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
                'unread_count' => Notification::where('user_id', $user->id)->whereNull('data->read_at')->count(),
            ],
        ]);
    }

    public function markRead(MarkNotificationsReadRequest $request): JsonResponse
    {
        $this->authorize($request, 'notifications.view');

        $user = $request->user();
        $ids = $request->input('ids');

        $query = Notification::where('user_id', $user->id)->whereNull('data->read_at');

        if (is_array($ids) && count($ids) > 0) {
            $query->whereIn('id', $ids);
        }

        $updated = DB::transaction(function () use ($query, $request) {
            $count = 0;
            $now = now()->toDateTimeString();

            foreach ($query->get() as $notification) {
                $data = $this->decodeData($notification->data);
                $data['read_at'] = $now;
                $notification->data = json_encode($data, JSON_UNESCAPED_UNICODE);
                $notification->save();
                $count++;
            }

            AuditLogger::record($request, 'notification.read', Notification::class, null, null, ['count' => $count]);

            return $count;
        });

        return response()->json(['message' => 'Notifications marked as read.', 'updated' => $updated]);
    }

    public function send(SendNotificationRequest $request): JsonResponse
    {
        $this->authorize($request, 'notifications.send');

        $data = $request->validated();

        $template = NotificationTemplate::where('key', $data['template_key'])->first();
        if (! $template) {
            return response()->json(['message' => 'Notification template not found.'], 404);
        }

        $recipient = User::find($data['user_id']);
        if (! $recipient) {
            return response()->json(['message' => 'Recipient not found.'], 404);
        }

        $notification = DB::transaction(function () use ($template, $recipient, $data, $request) {
            $payload = $data['data'] ?? [];
            $body = $this->render($template->body, $payload);
            $subject = $this->render((string) $template->subject, $payload);

            $notification = new Notification();
            $notification->template_key = $template->key;
            $notification->channel = $data['channel'];
            $notification->user_id = $recipient->id;
            $notification->subject = $subject ?: $template->name;
            $notification->body = $body;
            $notification->data = json_encode(array_merge($payload, ['queued_at' => now()->toDateTimeString()]), JSON_UNESCAPED_UNICODE);
            $notification->status = 'queued';
            $notification->attempts = 0;
            $notification->save();

            $this->recordDeliveryAttempt($notification, $template, $recipient);

            AuditLogger::record($request, 'notification.send', Notification::class, $notification->id, null, [
                'template_key' => $notification->template_key,
                'channel' => $notification->channel,
                'user_id' => $recipient->id,
                'status' => $notification->status,
            ]);

            return $notification;
        });

        if ($notification->channel === 'email') {
            try {
                $mailbox = DB::table('user_mailboxes')
                    ->where('email_address', 'noreply@setuserve.com')
                    ->where('is_active', true)
                    ->first();

                if (! $mailbox || ! $recipient->email) {
                    throw new \RuntimeException('The SetuServe notification mailbox is not configured or the recipient has no email address.');
                }

                $this->hostingerMail->send($mailbox->mailbox_resource_id, [
                    'to' => [$recipient->email],
                    'displayName' => 'SetuServe Notifications',
                    'subject' => $notification->subject ?: 'SetuServe notification',
                    'text' => $notification->body,
                ]);

                $notification->forceFill([
                    'status' => 'sent',
                    'attempts' => 1,
                    'sent_at' => now(),
                    'error' => null,
                ])->save();
            } catch (\Throwable $e) {
                report($e);
                $notification->forceFill([
                    'status' => 'failed',
                    'attempts' => 1,
                    'error' => $e->getMessage(),
                ])->save();
            }
        }

        return response()->json([
            'message' => $notification->channel === 'email'
                ? ($notification->status === 'sent' ? 'Email notification accepted by Hostinger.' : 'Email notification failed; see delivery error.')
                : 'Notification queued.',
            'data' => $notification,
        ], 201);
    }

    /**
     * Record the (simulated) delivery attempt without sending anything.
     */
    private function recordDeliveryAttempt(Notification $notification, NotificationTemplate $template, User $recipient): void
    {
        $error = null;

        if (! in_array($notification->channel, ['in_app', 'sms', 'email', 'whatsapp'], true)) {
            $error = 'Unsupported channel: '.$notification->channel;
        } elseif (empty($notification->body)) {
            $error = 'Rendered notification body is empty.';
        }

        $notification->attempts = 1;
        $notification->error = $error;

        if ($error === null && $notification->channel === 'in_app') {
            $notification->status = 'queued';
        }

        $notification->save();

        if ($error) {
            logger()->warning('Notification delivery attempt failed.', [
                'notification_id' => $notification->id,
                'template_key' => $template->key,
                'user_id' => $recipient->id,
                'error' => $error,
            ]);
        }
    }

    private function decodeData($value): array
    {
        if (is_array($value)) {
            return $value;
        }

        if (is_string($value) && $value !== '') {
            $decoded = json_decode($value, true);

            return is_array($decoded) ? $decoded : [];
        }

        return [];
    }

    private function render(?string $templateBody, array $data): string
    {
        if ($templateBody === null) {
            return '';
        }

        $replacements = [];

        foreach ($data as $key => $value) {
            if (is_array($value)) {
                $value = json_encode($value);
            }

            $replacements['{{'.$key.'}}'] = (string) $value;
            $replacements['{{ '.$key.' }}'] = (string) $value;
        }

        return strtr($templateBody, $replacements);
    }
}
