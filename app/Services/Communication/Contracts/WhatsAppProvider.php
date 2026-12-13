<?php

namespace App\Services\Communication\Contracts;

use App\Services\Communication\CommunicationResult;

interface WhatsAppProvider
{
    /**
     * Human readable provider identifier stored on the communication log.
     */
    public function name(): string;

    /**
     * Send a WhatsApp message. Implementations must never report a message as
     * delivered when it was only written to a log.
     */
    public function send(string $destination, string $body): CommunicationResult;
}
