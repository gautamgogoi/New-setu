<?php

namespace App\Services\Communication\Providers;

use App\Services\Communication\CommunicationResult;
use App\Services\Communication\Contracts\WhatsAppProvider;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Generic HTTP WhatsApp provider.
 *
 * The provider is configured through the "whatsapp" settings group so any
 * gateway that accepts a JSON payload with a destination and a body can be
 * plugged in without touching the application code. When no provider is
 * configured the channel falls back to the log adapter and the message is
 * never reported as delivered.
 */
class HttpWhatsAppProvider implements WhatsAppProvider
{
    public function __construct(
        private readonly string $endpoint,
        private readonly ?string $token,
        private readonly ?string $sender,
    ) {}

    public function name(): string
    {
        return 'http';
    }

    public function send(string $destination, string $body): CommunicationResult
    {
        try {
            $response = Http::withHeaders(array_filter([
                'Authorization' => $this->token ? 'Bearer '.$this->token : null,
                'Accept' => 'application/json',
            ]))
                ->timeout(20)
                ->post($this->endpoint, [
                    'to' => $destination,
                    'message' => $body,
                    'sender' => $this->sender,
                ]);

            if (! $response->successful()) {
                Log::error('WhatsApp provider rejected the message', [
                    'destination' => $destination,
                    'status' => $response->status(),
                ]);

                return CommunicationResult::failed('whatsapp:http', 'The WhatsApp provider responded with HTTP '.$response->status().'.');
            }

            $messageId = $response->json('message_id') ?? $response->json('id') ?? $response->json('messages.0.id');

            return CommunicationResult::sent('whatsapp:http', is_string($messageId) ? $messageId : null);
        } catch (Throwable $e) {
            Log::error('WhatsApp provider request failed', [
                'destination' => $destination,
                'error' => $e->getMessage(),
            ]);

            return CommunicationResult::failed('whatsapp:http', $e->getMessage());
        }
    }
}
