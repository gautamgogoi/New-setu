<?php

namespace App\Services\Communication\Channels;

use App\Services\Communication\CommunicationResult;
use App\Services\Communication\Contracts\CommunicationChannel;
use App\Services\Communication\Contracts\WhatsAppProvider;

class WhatsAppChannel implements CommunicationChannel
{
    public function __construct(
        private readonly WhatsAppProvider $provider,
    ) {}

    public function name(): string
    {
        return 'whatsapp';
    }

    public function send(string $destination, string $subject, string $body): CommunicationResult
    {
        // WhatsApp messages are plain text; the subject is prefixed so the
        // context is not lost.
        $message = $subject."\n\n".$body;

        return $this->provider->send($destination, $message);
    }
}
