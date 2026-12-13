<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\ChecksPermissions;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreNotificationTemplateRequest;
use App\Http\Requests\UpdateNotificationTemplateRequest;
use App\Models\NotificationTemplate;
use App\Support\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class NotificationTemplateController extends Controller
{
    use ChecksPermissions;

    public function index(Request $request): JsonResponse
    {
        $this->authorize($request, 'notifications.view');

        $query = NotificationTemplate::query();

        if ($request->filled('channel')) {
            $query->where('channel', $request->input('channel'));
        }

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('key', 'like', "%{$search}%")
                    ->orWhere('name', 'like', "%{$search}%")
                    ->orWhere('body', 'like', "%{$search}%");
            });
        }

        if ($request->has('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        $templates = $query->orderBy('key')->get();

        return response()->json(['data' => $templates]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'notifications.view');

        $template = NotificationTemplate::find($id);
        if (! $template) {
            return response()->json(['message' => 'Notification template not found.'], 404);
        }

        return response()->json(['data' => $template]);
    }

    public function store(StoreNotificationTemplateRequest $request): JsonResponse
    {
        $this->authorize($request, 'notifications.send');

        $data = $request->validated();

        $template = DB::transaction(function () use ($data, $request) {
            $template = new NotificationTemplate();
            $template->fill($data);
            $template->variables = json_encode($this->normaliseVariables($data['variables'] ?? [], $data['body']), JSON_UNESCAPED_UNICODE);
            $template->is_active = $data['is_active'] ?? true;
            $template->save();

            AuditLogger::record($request, 'notification_template.create', NotificationTemplate::class, $template->id, null, [
                'key' => $template->key,
                'channel' => $template->channel,
                'name' => $template->name,
            ]);

            return $template;
        });

        return response()->json(['message' => 'Notification template created.', 'data' => $template], 201);
    }

    public function update(UpdateNotificationTemplateRequest $request, int $id): JsonResponse
    {
        $this->authorize($request, 'notifications.send');

        $template = NotificationTemplate::find($id);
        if (! $template) {
            return response()->json(['message' => 'Notification template not found.'], 404);
        }

        $old = $template->only(['key', 'name', 'channel', 'subject', 'body', 'is_active']);

        $template = DB::transaction(function () use ($template, $request) {
            $data = $request->validated();
            $template->fill($data);

            if (array_key_exists('variables', $data)) {
                $template->variables = json_encode($this->normaliseVariables($data['variables'], $template->body), JSON_UNESCAPED_UNICODE);
            } else {
                $template->variables = json_encode($this->normaliseVariables($this->decodeVariables($template->variables), $template->body), JSON_UNESCAPED_UNICODE);
            }

            if (array_key_exists('is_active', $data)) {
                $template->is_active = (bool) $data['is_active'];
            }

            $template->save();

            AuditLogger::record($request, 'notification_template.update', NotificationTemplate::class, $template->id, $old, [
                'key' => $template->key,
                'channel' => $template->channel,
                'name' => $template->name,
                'subject' => $template->subject,
                'is_active' => $template->is_active,
            ]);

            return $template;
        });

        return response()->json(['message' => 'Notification template updated.', 'data' => $template]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorize($request, 'notifications.send');

        $template = NotificationTemplate::find($id);
        if (! $template) {
            return response()->json(['message' => 'Notification template not found.'], 404);
        }

        $old = $template->only(['key', 'name', 'channel']);

        DB::transaction(function () use ($template, $old, $request) {
            $template->delete();

            AuditLogger::record($request, 'notification_template.delete', NotificationTemplate::class, $template->id, $old, null);
        });

        return response()->json(['message' => 'Notification template deleted.']);
    }

    private function decodeVariables($value): array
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

    /**
     * Merge declared variables with the placeholders detected in the body ({{variable}}).
     */
    private function normaliseVariables($declared, string $body): array
    {
        $variables = [];

        foreach ((array) $declared as $name => $label) {
            $variables[(string) $name] = is_string($label) ? $label : (string) $label;
        }

        preg_match_all('/{{\s*([A-Za-z0-9_.]+)\s*}}/', (string) $body, $matches);

        foreach ($matches[1] ?? [] as $placeholder) {
            if (! array_key_exists($placeholder, $variables)) {
                $variables[$placeholder] = $placeholder;
            }
        }

        return $variables;
    }
}
