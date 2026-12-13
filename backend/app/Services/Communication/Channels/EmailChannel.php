<?php

namespace App\Services\Communication\Channels;

use App\Services\Communication\CommunicationResult;
use App\Services\Communication\Contracts\CommunicationChannel;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class EmailChannel implements CommunicationChannel
{
    public function name(): string
    {
        return 'email';
    }

    public function send(string $destination, string $subject, string $body): CommunicationResult
    {
        $mailer = (string) config('mail.default', 'log');

        try {
            Mail::mailer($mailer)->raw($body, function ($message) use ($destination, $subject) {
                $message->to($destination)->subject($subject);
            });
        } catch (Throwable $e) {
            Log::error('Application communication email failed', [
                'destination' => $destination,
                'error' => $e->getMessage(),
            ]);

            return CommunicationResult::failed('mail:'.$mailer, $e->getMessage());
        }

        // The log and array mailers write to a file instead of delivering the
        // message. Reporting them as "sent" would be a false delivery claim.
        if (in_array($mailer, ['log', 'array'], true)) {
            Log::info('Application communication email written to mail log', [
                'destination' => $destination,
                'subject' => $subject,
            ]);

            return CommunicationResult::logged('mail:'.$mailer, 'Email written to the mail log; no external delivery occurred.');
        }

        return CommunicationResult::sent('mail:'.$mailer);
    }
}
