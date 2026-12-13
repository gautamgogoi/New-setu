<?php

namespace App\Support;

class PermissionRegistry
{
    /**
     * @return array<string, array<int, array{0:string,1:string}>>
     */
    public static function groups(): array
    {
        return [
            'Partners' => [
                ['partners.view', 'View partners'],
                ['partners.create', 'Register partners'],
                ['partners.edit', 'Edit partner details'],
                ['partners.delete', 'Delete partners'],
                ['partners.approve', 'Approve or reject partners'],
                ['partners.suspend', 'Suspend or reactivate partners'],
                ['partners.assign', 'Assign field agents'],
                ['partners.download', 'Download partner documents'],
                ['partners.export', 'Export partner records'],
            ],
            'Employees & RMs' => [
                ['employees.view', 'View employees'],
                ['employees.create', 'Create employees'],
                ['employees.edit', 'Edit employees'],
                ['employees.delete', 'Delete employees'],
                ['employees.approve', 'Approve employee requests'],
                ['rms.view', 'View relationship managers'],
                ['rms.create', 'Create relationship managers'],
                ['rms.edit', 'Edit relationship managers'],
                ['rms.assign', 'Assign applications to RMs'],
            ],
            'Services & Products' => [
                ['services.view', 'View services'],
                ['services.create', 'Create services and products'],
                ['services.edit', 'Edit services and products'],
                ['services.delete', 'Delete services and products'],
                ['services.publish', 'Publish service catalogue'],
                ['forms.view', 'View form builder'],
                ['forms.create', 'Create application forms'],
                ['forms.edit', 'Edit application forms'],
                ['forms.publish', 'Publish application forms'],
                ['forms.delete', 'Delete application forms'],
            ],
            'Applications' => [
                ['applications.view', 'View applications'],
                ['applications.review', 'Review full application details'],
                ['applications.communicate', 'Send application details to partner or customer'],
                ['applications.create', 'Create applications'],
                ['applications.edit', 'Edit applications'],
                ['applications.approve', 'Approve applications'],
                ['applications.reject', 'Reject applications'],
                ['applications.assign', 'Assign applications'],
                ['applications.verify_documents', 'Verify documents'],
                ['applications.disbursement', 'Record and verify disbursement'],
                ['applications.download', 'Download application documents'],
                ['applications.export', 'Export applications'],
                ['applications.partner_actions', 'Take partner actions on own applications'],
            ],
            'Customers' => [
                ['customers.view', 'View customers'],
                ['customers.create', 'Register customers'],
                ['customers.edit', 'Edit customers'],
                ['customers.delete', 'Delete customers'],
                ['customers.export', 'Export customers'],
            ],
            'Financial' => [
                ['wallet.view', 'View wallet balances'],
                ['wallet.recharge', 'Recharge wallets'],
                ['wallet.adjust', 'Adjust wallet balances'],
                ['wallet.refund', 'Process refunds'],
                ['commission.view', 'View commission records'],
                ['commission.configure', 'Configure commission rules'],
                ['commission.approve', 'Approve commission'],
                ['commission.reverse', 'Reverse commission'],
                ['payouts.view', 'View payouts'],
                ['payouts.request', 'Request commission payouts'],
                ['payouts.approve', 'Approve commission payouts'],
                ['upi.view', 'View UPI payment manager'],
                ['upi.configure', 'Configure UPI collection settings'],
                ['upi.create', 'Create UPI collection orders'],
                ['upi.import', 'Import bank statements'],
                ['upi.reconcile', 'Run payment reconciliation'],
                ['upi.refund', 'Refund verified UPI payments'],
                ['upi.audit', 'View UPI audit logs'],
                ['reports.view', 'View reports'],
                ['reports.export', 'Export reports'],
                ['reports.download', 'Download PDF statements'],
            ],
            'Content & Support' => [
                ['blog.view', 'View blog'],
                ['blog.create', 'Create blog posts'],
                ['blog.edit', 'Edit blog posts'],
                ['blog.publish', 'Publish blog posts'],
                ['blog.delete', 'Delete blog posts'],
                ['tickets.view', 'View support tickets'],
                ['tickets.create', 'Create support tickets'],
                ['tickets.assign', 'Assign support tickets'],
                ['tickets.reply', 'Reply to support tickets'],
                ['notifications.view', 'View notifications'],
                ['notifications.send', 'Send notifications'],
                ['settings.view', 'View system settings'],
                ['settings.edit', 'Edit system settings'],
                ['audit.view', 'View audit logs'],
            ],
            'Field Agents & Centre Onboarding' => [
                ['field_agents.view', 'View field agents'],
                ['field_agents.create', 'Create field agent accounts'],
                ['field_agents.edit', 'Edit field agent information'],
                ['field_agents.suspend', 'Activate, suspend or deactivate field agents'],
                ['field_agents.assign', 'Assign field agents to geography and managers'],
                ['field_agents.view_visits', 'View field agent visit reports'],
                ['field_agents.view_centres', 'View field agent onboarded centres'],
                ['field_agents.view_leads', 'View field agent lead activity'],
                ['field_agents.self', 'Access own field agent panel'],
                ['centres.view', 'View centre registrations'],
                ['centres.create', 'Register new centres'],
                ['centres.edit', 'Edit centre registration details'],
                ['centres.review', 'Review centre KYC and payment details'],
                ['centres.approve', 'Approve centre registrations'],
                ['centres.reject', 'Reject centre registrations'],
                ['centres.assign', 'Reassign centres to another field agent'],
                ['centres.export', 'Export centre registration records'],
                ['onboarding_payments.view', 'View field agent / partner onboarding payments'],
                ['onboarding_payments.configure', 'Configure onboarding payment settings'],
                ['onboarding_payments.refund', 'Process onboarding payment refunds'],
                ['wallet_credit.view', 'View wallet credit monitoring report'],
                ['wallet_credit.retry', 'Retry failed wallet credits'],
                ['incentives.view', 'View field agent incentives'],
                ['incentives.configure', 'Configure field agent incentive rates'],
                ['incentives.approve', 'Approve or reject field agent incentives'],
                ['incentives.pay', 'Pay approved field agent incentives'],
            ],
            'Marketplace & Tags' => [
                ['marketplace.browse', 'Browse the partner service marketplace'],
                ['marketplace.tags.view', 'View promotional tags'],
                ['marketplace.tags.edit', 'Create and edit promotional tags'],
                ['marketplace.sections.view', 'View marketplace sections'],
                ['marketplace.sections.edit', 'Create and edit marketplace sections'],
                ['marketplace.banners.view', 'View promotional banners'],
                ['marketplace.banners.edit', 'Create and edit promotional banners'],
                ['marketplace.providers.view', 'View service providers'],
                ['marketplace.providers.edit', 'Create and edit service providers'],
                ['marketplace.referral.view', 'View referral configuration'],
                ['marketplace.referral.edit', 'Create and edit referral configuration'],
                ['marketplace.referral.verify', 'Verify referral conversions'],
                ['marketplace.referral.approve', 'Approve and credit referral commission'],
            ],
            'Master Distributor' => [
                ['md.view', 'Open the Master Distributor panel'],
                ['md.network.manage', 'Manage the distributors and direct retail partners of the network'],
                ['md.onboarding.manage', 'Submit and track network onboarding applications'],
                ['md.pricing.view', 'View service charges and network margins'],
                ['md.pricing.manage', 'Configure service charges and network margins'],
                ['md.applications.view', 'View the applications of the network'],
                ['md.transactions.view', 'View the transactions of the network'],
                ['md.wallet.view', 'View the wallets of the Master Distributor'],
                ['md.payout.request', 'Request a commission payout'],
                ['md.reports.view', 'View the network reports'],
                ['md.communication.send', 'Send announcements to the network'],
                ['md.support.manage', 'Manage the support tickets of the network'],
                ['md.field_agents.view', 'View the field agents assigned to the network'],
            ],
            'SEO' => [
                ['seo.view', 'View SEO management'],
                ['seo.edit', 'Edit page metadata, keywords and content'],
                ['seo.locations', 'Manage location and service area pages'],
                ['seo.faq', 'Manage the FAQ library'],
                ['seo.redirects', 'Manage redirects'],
                ['seo.business', 'Manage business information and local SEO'],
                ['seo.audit', 'Run the SEO audit and manage findings'],
                ['seo.analytics', 'Manage analytics and Search Console integration'],
            ],
        ];
    }

    /**
     * @return array<int, array{group:string, name:string, label:string}>
     */
    public static function flat(): array
    {
        $rows = [];

        foreach (self::groups() as $group => $items) {
            foreach ($items as [$name, $label]) {
                $rows[] = ['group' => $group, 'name' => $name, 'label' => $label];
            }
        }

        return $rows;
    }

    /**
     * The permissions a role must never hold, whatever the defaults say.
     *
     * The defaults only add permissions, so a role that was granted extra
     * permissions earlier keeps them. This list is the corrective: a Retail
     * Partner can never change the processing status of an application, no
     * matter how the role was configured.
     *
     * @return array<string, array<int, string>>
     */
    public static function forbiddenFor(): array
    {
        return [
            'retail_partner' => [
                'applications.edit',
                'applications.approve',
                'applications.reject',
                'applications.assign',
                'applications.verify_documents',
                'applications.disbursement',
                'applications.review',
                'applications.communicate',
                'wallet.adjust',
                'wallet.refund',
                'payouts.approve',
            ],
            'distributor' => [
                'applications.edit',
                'applications.approve',
                'applications.reject',
                'applications.assign',
                'applications.verify_documents',
                'applications.disbursement',
                'applications.review',
                'applications.communicate',
                'partners.create',
                'partners.edit',
                'partners.delete',
                'partners.approve',
                'partners.suspend',
                'partners.assign',
                'partners.download',
                'partners.export',
                'commission.approve',
                'commission.reverse',
                'commission.configure',
                'payouts.approve',
                'wallet.adjust',
                'wallet.refund',
            ],
            'master_distributor' => [
                'applications.edit',
                'applications.approve',
                'applications.reject',
                'applications.assign',
                'applications.verify_documents',
                'applications.disbursement',
                'applications.review',
                'applications.communicate',
                'partners.create',
                'partners.edit',
                'partners.delete',
                'partners.approve',
                'partners.suspend',
                'partners.assign',
                'partners.download',
                'partners.export',
                'commission.approve',
                'commission.reverse',
                'commission.configure',
                'payouts.approve',
                'wallet.adjust',
                'wallet.refund',
            ],
            'field_agent' => [
                'applications.edit',
                'applications.approve',
                'applications.reject',
                'applications.assign',
                'applications.verify_documents',
                'applications.disbursement',
                'applications.review',
                'applications.communicate',
                'partners.edit',
                'partners.delete',
                'partners.approve',
                'partners.suspend',
                'partners.assign',
                'partners.download',
                'partners.export',
                'commission.approve',
                'commission.reverse',
                'commission.configure',
                'payouts.approve',
                'wallet.adjust',
                'wallet.refund',
            ],
        ];
    }

    /**
     * Default permission sets per role slug.
     *
     * @return array<string, array<int, string>>
     */
    public static function roleDefaults(): array
    {
        $all = array_column(self::flat(), 'name');

        // Communication to the partner or the customer is restricted to the
        // back office and the relationship managers, never to the network.
        // The ReportBuilder scopes every report to the signed in partner, so
        // a partner can read their own statements without seeing anyone
        // else's numbers.
        $partner = array_values(array_filter($all, fn ($p) => str_starts_with($p, 'applications.') || str_starts_with($p, 'customers.') || str_starts_with($p, 'wallet.') || str_starts_with($p, 'payouts.') || str_starts_with($p, 'commission.view') || str_starts_with($p, 'tickets.') || str_starts_with($p, 'notifications.') || str_starts_with($p, 'reports.') || $p === 'services.view'));

        // A partner never holds a back-office application permission. The
        // partner may read, raise and act on their own applications, but the
        // processing status is only ever changed by the back office.
        $partner = array_values(array_diff($partner, [
            'applications.review',
            'applications.communicate',
            'applications.edit',
            'applications.approve',
            'applications.reject',
            'applications.assign',
            'applications.verify_documents',
            'applications.disbursement',
            'wallet.adjust',
            'wallet.refund',
            'payouts.approve',
        ]));

        // The partner side of the application actions.
        $partner[] = 'applications.partner_actions';

        // A partner browses the marketplace but never configures it.
        $partner[] = 'marketplace.browse';

        $fieldAgent = array_values(array_filter($all, fn ($p) => $p === 'partners.view'
            || $p === 'partners.create'
            || str_starts_with($p, 'applications.view') || str_starts_with($p, 'applications.create')
            || str_starts_with($p, 'commission.view') || str_starts_with($p, 'wallet.view')
            || str_starts_with($p, 'reports.download') || str_starts_with($p, 'notifications.')
            || str_starts_with($p, 'tickets.') || str_starts_with($p, 'customers.') || $p === 'services.view'));

        $fieldAgent = array_values(array_diff($fieldAgent, ['applications.review', 'applications.communicate']));

        $fieldAgent[] = 'marketplace.browse';

        // A field agent works exclusively inside their own panel: own
        // centres, own leads, own visits, own incentives and own payouts.
        $fieldAgent = array_merge($fieldAgent, [
            'field_agents.self',
            'centres.view',
            'centres.create',
            'centres.edit',
            'incentives.view',
            'notifications.view',
        ]);

        $rm = array_values(array_filter($all, fn ($p) => str_starts_with($p, 'applications.') || str_starts_with($p, 'customers.') || str_starts_with($p, 'commission.view') || str_starts_with($p, 'wallet.view') || str_starts_with($p, 'reports.') || str_starts_with($p, 'notifications.') || str_starts_with($p, 'tickets.') || $p === 'services.view'));

        $rm[] = 'marketplace.browse';

        // A Distributor reads the partners of its own network. It never holds
        // a back-office partner permission: registering, approving and
        // suspending a partner are the Super Admin's decisions.
        $distributor = array_values(array_filter($all, fn ($p) => $p === 'partners.view'
            || str_starts_with($p, 'applications.view')
            || str_starts_with($p, 'commission.view')
            || str_starts_with($p, 'payouts.')
            || str_starts_with($p, 'wallet.view')
            || str_starts_with($p, 'reports.')
            || str_starts_with($p, 'notifications.') || str_starts_with($p, 'tickets.')
            || $p === 'services.view'));

        $distributor = array_values(array_diff($distributor, ['applications.review', 'applications.communicate']));

        $distributor[] = 'marketplace.browse';

        // The Master Distributor runs a network of its own: it configures
        // the service charges and the margins of the distributors and direct
        // retailers below it, and it monitors the whole network.
        //
        // It holds no back-office partner permission either. It raises an
        // onboarding application for a new member and the Super Admin is the
        // one who approves it and creates the account.
        $masterDistributor = array_values(array_filter($all, fn ($p) => str_starts_with($p, 'md.')
            || str_starts_with($p, 'applications.view')
            || str_starts_with($p, 'commission.') || str_starts_with($p, 'payouts.')
            || str_starts_with($p, 'wallet.view') || str_starts_with($p, 'reports.')
            || str_starts_with($p, 'notifications.') || str_starts_with($p, 'tickets.')
            || $p === 'services.view'));

        $masterDistributor = array_values(array_diff($masterDistributor, ['applications.review', 'applications.communicate']));

        $masterDistributor[] = 'marketplace.browse';

        return [
            'admin_staff' => $all,
            'finance_manager' => array_values(array_filter($all, fn ($p) => str_starts_with($p, 'commission.') || str_starts_with($p, 'payouts.') || str_starts_with($p, 'wallet.') || str_starts_with($p, 'reports.') || str_starts_with($p, 'upi.') || $p === 'audit.view' || str_starts_with($p, 'applications.view') || $p === 'applications.review' || str_starts_with($p, 'partners.view') || $p === 'centres.view' || $p === 'centres.review' || str_starts_with($p, 'onboarding_payments.') || str_starts_with($p, 'wallet_credit.') || str_starts_with($p, 'incentives.'))),
            'relationship_manager' => $rm,
            'master_distributor' => $masterDistributor,
            'distributor' => $distributor,
            'field_agent' => $fieldAgent,
            'retail_partner' => $partner,
        ];
    }
}
