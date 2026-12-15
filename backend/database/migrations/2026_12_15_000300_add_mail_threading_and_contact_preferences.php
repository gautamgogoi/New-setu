<?php

use Illuminate\\Database\\Migrations\\Migration;
use Illuminate\\Database\\Schema\\Blueprint;
use Illuminate\\Support\\Facades\\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('applications') && ! Schema::hasColumn('applications', 'communication_preference')) {
            Schema::table('applications', function (Blueprint $table): void {
                $table->string('communication_preference', 30)->nullable()->after('communication_target');
            });
        }

        if (Schema::hasTable('application_communications')) {
            Schema::table('application_communications', function (Blueprint $table): void {
                if (! Schema::hasColumn('application_communications', 'direction')) {
                    $table->string('direction', 10)->default('outbound')->after('channel')->index();
                }
                if (! Schema::hasColumn('application_communications', 'thread_key')) {
                    $table->string('thread_key', 120)->nullable()->index();
                }
                if (! Schema::hasColumn('application_communications', 'message_id')) {
                    $table->string('message_id', 255)->nullable()->index();
                }
                if (! Schema::hasColumn('application_communications', 'in_reply_to')) {
                    $table->string('in_reply_to', 255)->nullable()->index();
                }
                if (! Schema::hasColumn('application_communications', 'references_header')) {
                    $table->text('references_header')->nullable();
                }
                if (! Schema::hasColumn('application_communications', 'recipients')) {
                    $table->json('recipients')->nullable();
                }
                if (! Schema::hasColumn('application_communications', 'cc_recipients')) {
                    $table->json('cc_recipients')->nullable();
                }
                if (! Schema::hasColumn('application_communications', 'bcc_recipients')) {
                    $table->json('bcc_recipients')->nullable();
                }
                if (! Schema::hasColumn('application_communications', 'received_at')) {
                    $table->timestamp('received_at')->nullable()->index();
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('application_communications')) {
            $columns = [
                'direction', 'thread_key', 'message_id', 'in_reply_to',
                'references_header', 'recipients', 'cc_recipients',
                'bcc_recipients', 'received_at',
            ];
            $drop = array_values(array_filter($columns, fn (string $column): bool => Schema::hasColumn('application_communications', $column)));
            if ($drop) {
                Schema::table('application_communications', function (Blueprint $table) use ($drop): void {
                    $table->dropColumn($drop);
                });
            }
        }

        if (Schema::hasTable('applications') && Schema::hasColumn('applications', 'communication_preference')) {
            Schema::table('applications', function (Blueprint $table): void {
                $table->dropColumn('communication_preference');
            });
        }
    }
};
