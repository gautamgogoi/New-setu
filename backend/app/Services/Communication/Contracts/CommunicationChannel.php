<?php

namespace App\Services\Communication\Contracts;

use App\Services\Communication\CommunicationResult;

interface CommunicationChannel
{
    /**
     * The channel identifier persisted on application_communications.
     */
    public function name(): string;

    /**
     * Deliver a message. Implementations must never report a message as
     * delivered when it was only written to a log or a dev mailbox.
     */
    public function send(string $destination, string $subject, string $body): CommunicationResult;
}
