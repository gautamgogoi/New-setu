<?php

namespace App\Services\Communication;

use App\Models\Application;
use App\Models\ApplicationCommunication;
use App\Models\Customer;
use App\Models\Partner;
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
