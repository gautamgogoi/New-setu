<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class ResetPasswordNotification extends Notification
{
    /**
     * The plain (unhashed) reset token issued by the password broker.
     */
    public function __construct(
        public readonly string $token,
        public readonly string $email,
    ) {
    }

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $url = $this->resetUrl();

        return (new MailMessage)
            ->subject('Reset your SetuServe password')
            ->greeting('Hello '.($notifiable->name ?: 'there').',')
            ->line('We received a request to reset the password for your SetuServe account.')
            ->action('Reset password', $url)
            ->line('This link expires in '.config('password_reset.expire_minutes').' minutes.')
            ->line('If you did not request a password reset you can safely ignore this email — your password will stay unchanged.');
    }

    public function resetUrl(): string
    {
        $query = http_build_query([
            'token' => $this->token,
            'email' => $this->email,
        ]);

        return config('password_reset.frontend_url').'/reset-password?'.$query;
    }
}
