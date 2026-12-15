<?php

namespace App\\Services\\Communication\\Channels;

use App\\Services\\Communication\\CommunicationResult;
use App\\Services\\Communication\\Contracts\\CommunicationChannel;
use App\\Services\\HostingerMailService;
use Illuminate\\Support\\Facades\\DB;
use Throwable;

class EmailChannel implements CommunicationChannel
{
    public function __construct(private readonly HostingerMailService $hostingerMail) {}

    public function name(): string
    {
        return 'email';
    }

    public function send(string $destination, string $subject, string $body): CommunicationResult
    {
        try {
            $mailbox = DB::table('user_mailboxes')
                ->where('email_address', 'noreply@setuserve.com')
                ->where('is_active', true)
                ->first();

            if (! $mailbox || ! filter_var($destination, FILTER_VALIDATE_EMAIL)) {
                return CommunicationResult::failed(
                    'hostinger-mail-api',
                    'The notification mailbox is not linked or the recipient email address is invalid.'
                );
            }

            $this->hostingerMail->send($mailbox->mailbox_resource_id, [
                'to' => [$destination],
                'displayName' => 'SetuServe',
                'subject' => $subject,
                'text' => $body,
            ]);

            return CommunicationResult::sent('hostinger-mail-api');
        } catch (Throwable $e) {
            report($e);

            return CommunicationResult::failed('hostinger-mail-api', $e->getMessage());
        }
    }
}
