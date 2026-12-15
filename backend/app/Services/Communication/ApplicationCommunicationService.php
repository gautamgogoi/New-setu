<?php

namespace App\Services\Communication;

use App\Models\Application;
use App\Models\ApplicationCommunication;
use App\Models\Customer;
use App\Models\Partner;
use App\Models\Notification;
use App\Services\HostingerMailService;
use Illuminate\Support\Facades\DB;
use App\Services\Communication\Channels\EmailChannel;
use App\Services\Communication\Contracts\CommunicationChannel;
use App\Services\Communication\Contracts\WhatsAppProvider;
use App\Services\Communication\Providers\HttpWhatsAppProvider;
use App\Services\Communication\Providers\LogWhatsAppProvider;
use App\Support\GatewaySettings;
use Illuminate\Support\Str;

class ApplicationCommunicationService
{
    public const TARGET_PARTNER = 'partner';

    public const TARGET_CUSTOMER = 'customer';

    public function __construct(
        private readonly EmailChannel $email,
        private readonly HostingerMailService $hostingerMail,
    ) {}

    /**
     * Send the application details to the partner or the customer over the
     * requested channel and record the attempt against the application.
     */
    public function send(
        Application $application,
        string $channel,
        string $recipientType,
        ?string $destination,
        ?string $subject,
        ?string $body,
        ?int $sentBy = null,
    ): ApplicationCommunication {
        $recipientType = $recipientType === self::TARGET_PARTNER
            ? self::TARGET_PARTNER
            : self::TARGET_CUSTOMER;

        $channel = $channel === 'whatsapp' ? 'whatsapp' : 'email';

        [$defaultDestination, $recipientName] = $this->resolveRecipient($application, $recipientType, $channel);

        $destination = trim((string) $destination) !== '' ? trim((string) $destination) : $defaultDestination;

        $subject = $subject !== null && trim($subject) !== ''
            ? trim($subject)
            : 'Application '.$application->application_code.' — SetuServe';

        $body = $body !== null && trim($body) !== ''
            ? $body
            : $this->defaultBody($application, $recipientType);

        $record = ApplicationCommunication::create([
            'application_id' => $application->id,
            'channel' => $channel,
            'recipient_type' => $recipientType,
            'recipient_name' => $recipientName,
            'destination' => $destination,
            'subject' => $subject,
            'body' => $body,
            'status' => 'queued',
            'sent_by' => $sentBy,
        ]);

        if ($destination === '' || $destination === null) {
            $record->forceFill([
                'status' => 'failed',
                'provider' => $channel.':none',
                'error' => $channel === 'email'
                    ? 'No email address is available for the '.$recipientType.'.'
                    : 'No mobile number is available for the '.$recipientType.'.',
            ])->save();

            return $record;
        }

        $result = $this->channel($channel)->send($destination, $subject, $body);

        $record->forceFill([
            'status' => $result->status,
            'provider' => $result->provider,
            'provider_message_id' => $result->providerMessageId,
            'error' => $result->error ?? ($result->note ? $result->note : null),
            'sent_at' => $result->isDelivered() ? now() : null,
        ])->save();

        return $record;
    }


    /**
     * Deliver the complete submitted application summary to its assigned RM.
     * The email is sent through the configured SetuServe notification mailbox;
     * uploaded document files and raw download URLs are never attached.
     */
    public function notifyAssignedRm(Application $application): void
    {
        $application->loadMissing(['customer', 'service', 'product', 'partner', 'assignedRm.user', 'responses', 'documents']);
        $rmUser = $application->assignedRm?->user;

        if (! $rmUser) {
            $admins = \App\Models\User::whereHas('role', fn ($q) => $q->whereIn('slug', ['super_admin', 'admin_staff']))->get();
            foreach ($admins as $admin) {
                Notification::create([
                    'template_key' => 'new_lead_unassigned',
                    'channel' => 'in_app',
                    'user_id' => $admin->id,
                    'notifiable_type' => Application::class,
                    'notifiable_id' => $application->id,
                    'subject' => 'New application needs RM assignment',
                    'body' => 'Application '.$application->application_code.' has been submitted without a product/category RM rule. Assign an RM from the CRM.',
                    'data' => ['application_id' => $application->id, 'application_code' => $application->application_code, 'event' => 'new_lead_unassigned'],
                    'status' => 'sent',
                    'attempts' => 1,
                    'sent_at' => now(),
                ]);
            }
            return;
        }

        $responseLines = $application->responses->map(function ($response) {
            return $response->field_name.': '.$response->value;
        })->all();

        $documentLines = $application->documents->map(function ($document) {
            return ($document->label ?: $document->doc_type).' — '.($document->status ?: 'pending');
        })->all();

        $body = implode("\n", array_filter([
            'A new SetuServe application has been assigned to you.',
            '',
            'Application: '.$application->application_code,
            'Status: '.$application->status,
            'Customer: '.($application->customer?->name ?? '—'),
            'Customer mobile: '.($application->customer?->mobile ?? '—'),
            'Customer email: '.($application->customer?->email ?? '—'),
            'Service: '.($application->service?->name ?? '—'),
            'Product: '.($application->product?->name ?? '—'),
            'Partner: '.($application->partner?->business_name ?? '—'),
            'Partner email: '.($application->partner?->email ?? '—'),
            'Submitted: '.optional($application->submitted_at)->format('d M Y, h:i A'),
            '',
            'Submitted form data:',
            $responseLines ? implode("\n", $responseLines) : 'No additional form responses.',
            '',
            'Uploaded documents (securely stored in the CRM; not attached):',
            $documentLines ? implode("\n", $documentLines) : 'No documents uploaded.',
            '',
            'Please sign in to SetuServe to review the application and its protected documents.',
            'https://setuserve.com/dashboard/applications',
            '',
            'SetuServe — ScoreCare Solutions OPC Private Limited',
        ]));

        $notification = Notification::create([
            'template_key' => 'new_application_rm_email',
            'channel' => 'email',
            'user_id' => $rmUser->id,
            'notifiable_type' => Application::class,
            'notifiable_id' => $application->id,
            'subject' => 'New lead assigned: '.$application->application_code,
            'body' => $body,
            'data' => ['application_id' => $application->id, 'application_code' => $application->application_code, 'event' => 'new_application_rm_email'],
            'status' => 'queued',
            'attempts' => 0,
        ]);

        try {
            $mailbox = DB::table('user_mailboxes')
                ->where('email_address', 'noreply@setuserve.com')
                ->where('is_active', true)
                ->first();

            if (! $mailbox || ! $rmUser->email) {
                throw new \RuntimeException('The active noreply@setuserve.com mailbox is not linked, or the assigned RM has no email address.');
            }

            $this->hostingerMail->send($mailbox->mailbox_resource_id, [
                'to' => [$rmUser->email],
                'displayName' => 'SetuServe Notifications',
                'subject' => 'New lead assigned: '.$application->application_code,
                'text' => $body,
            ]);

            $notification->forceFill([
                'status' => 'sent',
                'attempts' => 1,
                'sent_at' => now(),
                'error' => null,
            ])->save();
        } catch (\Throwable $e) {
            report($e);
            $notification->forceFill([
                'status' => 'failed',
                'attempts' => 1,
                'error' => $e->getMessage(),
            ])->save();
        }

        Notification::create([
            'template_key' => 'new_lead_assigned',
            'channel' => 'in_app',
            'user_id' => $rmUser->id,
            'notifiable_type' => Application::class,
            'notifiable_id' => $application->id,
            'subject' => 'New lead assigned to you',
            'body' => 'Application '.$application->application_code.' has been assigned to you. Email status: '.$notification->status.'.',
            'data' => ['application_id' => $application->id, 'application_code' => $application->application_code, 'event' => 'new_lead_assigned', 'email_status' => $notification->status],
            'status' => 'sent',
            'attempts' => 1,
            'sent_at' => now(),
        ]);
    }

    public function channel(string $channel): CommunicationChannel
    {
        return match ($channel) {
            'whatsapp' => new Channels\WhatsAppChannel($this->whatsappProvider()),
            default => $this->email,
        };
    }

    public function whatsappProvider(): WhatsAppProvider
    {
        $endpoint = GatewaySettings::get('whatsapp', 'provider_endpoint');

        if ($endpoint) {
            return new HttpWhatsAppProvider(
                $endpoint,
                GatewaySettings::get('whatsapp', 'provider_token'),
                GatewaySettings::get('whatsapp', 'sender'),
            );
        }

        return new LogWhatsAppProvider();
    }

    /**
     * @return array{0: ?string, 1: ?string}
     */
    private function resolveRecipient(Application $application, string $recipientType, string $channel): array
    {
        if ($recipientType === self::TARGET_PARTNER) {
            /** @var ?Partner $partner */
            $partner = $application->relationLoaded('partner') ? $application->partner : $application->partner()->first();

            if (! $partner) {
                return [null, null];
            }

            return $channel === 'email'
                ? [$partner->email, $partner->business_name]
                : [$partner->mobile, $partner->business_name];
        }

        /** @var ?Customer $customer */
        $customer = $application->relationLoaded('customer') ? $application->customer : $application->customer()->first();

        if (! $customer) {
            return [null, null];
        }

        return $channel === 'email'
            ? [$customer->email, $customer->name]
            : [$customer->mobile, $customer->name];
    }

    private function defaultBody(Application $application, string $recipientType): string
    {
        $application->loadMissing(['customer', 'service', 'product', 'partner', 'assignedRm', 'responses', 'documents']);

        $lines = [
            'Hello '.($recipientType === self::TARGET_PARTNER
                ? ($application->partner?->business_name ?? 'Partner')
                : ($application->customer?->name ?? 'Customer')).',',
            '',
            'Please find the details of the service request below.',
            '',
            'Application code: '.$application->application_code,
            'Status: '.$application->status,
            'Service: '.($application->service?->name ?? '—'),
            'Product: '.($application->product?->name ?? '—'),
            'Customer: '.($application->customer?->name ?? '—'),
            'Partner: '.($application->partner?->business_name ?? '—'),
            'Service charge: ₹'.number_format((float) $application->service_charge, 2),
            'Customer price: ₹'.number_format((float) $application->customer_price, 2),
            'Submitted at: '.optional($application->submitted_at)->format('d M Y, h:i A'),
            'Assigned relationship manager: '.($application->assignedRm?->name ?? 'Unassigned'),
            '',
        ];

        if ($application->responses->isNotEmpty()) {
            $lines[] = 'Form responses:';

            foreach ($application->responses as $response) {
                $lines[] = '- '.$response->field_name.': '.$response->value;
            }

            $lines[] = '';
        }

        if ($application->documents->isNotEmpty()) {
            $lines[] = 'Documents submitted:';

            foreach ($application->documents as $document) {
                $lines[] = '- '.($document->label ?: $document->doc_type).' ('.$document->status.')';
            }

            $lines[] = '';
        }

        $lines[] = 'Regards,';
        $lines[] = 'SetuServe — ScoreCare Solutions OPC Private Limited';
        $lines[] = 'Connecting Services. Empowering Businesses.';

        return implode("\n", $lines);
    }

    public static function subjectFor(Application $application, string $recipientType): string
    {
        return Str::of('Application '.$application->application_code.' — ')
            ->append($recipientType === self::TARGET_PARTNER ? 'Partner update' : 'Customer update')
            ->toString();
    }
}
