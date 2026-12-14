<?php

namespace App\Services;

use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class HostingerMailService
{
    private function request()
    {
        $settings = DB::table('mail_provider_settings')->where('provider', 'hostinger')->first();
        $token = $settings?->encrypted_token
            ? Crypt::decryptString($settings->encrypted_token)
            : (string) config('services.hostinger_mail.api_token');
        $baseUrl = $settings?->base_url ?: (string) config('services.hostinger_mail.base_url', 'https://api.mail.hostinger.com');

        if ($token === '') {
            throw new RuntimeException('HOSTINGER_MAIL_API_TOKEN is missing.');
        }

        return Http::baseUrl(rtrim($baseUrl, '/'))
            ->withToken($token)
            ->acceptJson()
            ->asJson()
            ->timeout(25);
    }

    private function path(string $id, string $suffix = ''): string
    {
        return '/api/v1/mailboxes/' . rawurlencode($id) . $suffix;
    }

    public function folders(string $id): array
    {
        return $this->request()->get($this->path($id, '/folders'))->throw()->json('data', []);
    }

    public function messages(string $id, string $folder, int $page, int $perPage): array
    {
        $r = $this->request()->get(
            $this->path($id, '/folders/' . rawurlencode($folder) . '/messages'),
            ['page' => $page, 'perPage' => min(50, max(1, $perPage)), 'sort' => '-uid']
        )->throw();

        return ['data' => $r->json('data', []), 'pagination' => $r->json('pagination')];
    }

    public function message(string $id, string $folder, int $uid): array
    {
        $p = '/folders/' . rawurlencode($folder) . '/messages/' . $uid;
        $message = $this->request()->get($this->path($id, $p))->throw()->json('data', []);
        $body = $this->request()->get($this->path($id, $p . '/text'))->throw()->json('data', []);
        return ['message' => $message, 'body' => $body];
    }

    public function send(string $id, array $payload): void
    {
        $this->request()->post($this->path($id, '/send'), $payload)->throw();
    }

    public function searchMessages(string $id, string $folder, array $criteria, int $page, int $perPage): array
    {
        $r = $this->request()->post(
            $this->path($id, '/folders/' . rawurlencode($folder) . '/messages/search') . '?page=' . $page . '&perPage=' . min(100, max(1, $perPage)),
            $criteria
        )->throw();
        return ['data' => $r->json('data', []), 'pagination' => $r->json('pagination')];
    }

    public function moveMessage(string $id, string $folder, int $uid, string $targetFolder): void
    {
        $this->request()->post(
            $this->path($id, '/folders/' . rawurlencode($folder) . '/messages/' . $uid . '/move'),
            ['targetFolder' => $targetFolder]
        )->throw();
    }

    public function updateFlags(string $id, string $folder, int $uid, array $addFlags = [], array $removeFlags = []): array
    {
        $payload = [];
        if ($addFlags) $payload['addFlags'] = $addFlags;
        if ($removeFlags) $payload['removeFlags'] = $removeFlags;
        return $this->request()->patch(
            $this->path($id, '/folders/' . rawurlencode($folder) . '/messages/' . $uid),
            $payload
        )->throw()->json('data', []);
    }

    public function createDraft(string $id, array $payload): array
    {
        return $this->request()->post($this->path($id, '/drafts'), $payload)->throw()->json('data', []);
    }

    public function quota(string $id): array
    {
        return $this->request()->get($this->path($id, '/quota'))->throw()->json('data', []);
    }

    public function createFolder(string $id, string $name): array
    {
        return $this->request()->post($this->path($id, '/folders'), ['name' => $name])->throw()->json('data', []);
    }

    public function markRead(string $id, string $folder, int $uid): array
    {
        return $this->request()->patch(
            $this->path($id, '/folders/' . rawurlencode($folder) . '/messages/' . $uid),
            ['addFlags' => ['\\Seen']]
        )->throw()->json('data', []);
    }
}
