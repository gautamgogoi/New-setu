<?php

namespace App\Services\Communication;

/**
 * Immutable outcome of a single communication attempt.
 *
 * The status is deliberately honest: a message that was only written to the
 * application log is never reported as "sent" or "delivered".
 */
final class CommunicationResult
{
    public const STATUS_SENT = 'sent';

    public const STATUS_LOGGED = 'logged';

    public const STATUS_FAILED = 'failed';

    public function __construct(
        public readonly string $status,
        public readonly ?string $provider = null,
        public readonly ?string $providerMessageId = null,
        public readonly ?string $error = null,
        public readonly ?string $note = null,
    ) {}

    public static function sent(?string $provider = null, ?string $providerMessageId = null): self
    {
        return new self(self::STATUS_SENT, $provider, $providerMessageId);
    }

    public static function logged(?string $provider = null, ?string $note = null): self
    {
        return new self(self::STATUS_LOGGED, $provider, null, null, $note);
    }

    public static function failed(?string $provider = null, ?string $error = null): self
    {
        return new self(self::STATUS_FAILED, $provider, null, $error);
    }

    public function isDelivered(): bool
    {
        return $this->status === self::STATUS_SENT;
    }
}
