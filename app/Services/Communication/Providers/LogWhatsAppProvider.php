<?php

namespace App\Services\Communication\Providers;

use App\Services\Communication\CommunicationResult;
use App\Services\Communication\Contracts\WhatsAppProvider;
use Illuminate\Support\Facades\Log;

/**
 * Development fallback that writes the message to the application log.
 *
 * It never reports a delivery because none happened.
 */
class LogWhatsAppProvider implements WhatsAppProvider
{
    public function name(): string
    {
        return 'log';
    }

    public function send(string $destination, string $body): CommunicationResult
    {
        Log::info('WhatsApp message written to log (no provider configured)', [
            'destination' => $destination,
            'body' => $body,
        ]);

        return CommunicationResult::logged(
            'whatsapp:log',
            'No WhatsApp provider is configured. The message was written to the application log and was not delivered.'
        );
    }
}
