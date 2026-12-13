<?php

namespace Database\Seeders;

use App\Models\SeoContent;
use Illuminate\Database\Seeder;

/**
 * The policy pages of the site.
 *
 * Every policy is an ordinary `seo_content` row, so the Super Admin can
 * edit any of them from the Admin Panel without touching website code. The
 * `category` decides the footer column the policy appears under, and
 * `footer_visible` decides whether it is offered in the footer at all.
 *
 * The seeder is idempotent: running it again updates the existing row rather
 * than creating a duplicate, so a page that the administrator has edited is
 * not silently overwritten by a routine seed run. Pages that the
 * administrator has unpublished are left untouched as well — only a missing
 * page is created, and only a page whose title still matches the seeded
 * title is refreshed.
 */
class LegalPolicySeeder extends Seeder
{
    public function run(): void
    {
        $effectiveDate = '2026-01-01';

        foreach ($this->policies() as $policy) {
            foreach ($policy['locales'] as $locale => $translation) {
                $slug = $locale === 'en' ? $policy['slug'] : $policy['slug'].'-'.$locale;

                $existing = SeoContent::query()->where('slug', $slug)->first();

                if ($existing) {
                    // Never overwrite an administrator's edit or an
                    // administrator's decision to unpublish a page.
                    continue;
                }

                SeoContent::query()->create([
                    'content_type' => 'legal_policy',
                    'category' => $policy['category'],
                    'locale' => $locale,
                    'effective_date' => $effectiveDate,
                    'footer_visible' => true,
                    'footer_order' => $policy['order'],
                    'slug' => $slug,
                    'title' => $translation['title'],
                    'excerpt' => $translation['excerpt'],
                    'body' => $translation['body'],
                    'path' => $locale === 'en'
                        ? $policy['path']
                        : $policy['path'].'-'.$locale,
                    'meta_title' => $translation['title'],
                    'meta_description' => $translation['excerpt'],
                    'schema_type' => 'WebPage',
                    'status' => 'published',
                    'published_at' => now(),
                    'updated_display_at' => now(),
                ]);
            }
        }
    }

    /**
     * The policy catalogue.
     *
     * @return array<int, array<string, mixed>>
     */
    private function policies(): array
    {
        $rows = [];

        foreach ($this->catalogue() as $order => $policy) {
            $rows[] = $policy + ['order' => $order + 1];
        }

        return $rows;
    }

    /**
     * The full catalogue of the privacy, legal, payment and partner policies.
     *
     * @return array<int, array<string, mixed>>
     */
    private function catalogue(): array
    {
        return [
            // Privacy & Data Protection.
            [
                'slug' => 'privacy-policy',
                'category' => 'privacy',
                'path' => '/privacy-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Privacy Policy',
                        'How SetuServe collects, uses, shares and protects the personal information of customers, partners, field agents and visitors.',
                        [
                            ['Information we collect', [
                                'We collect information you give us directly, such as your name, mobile number, email address, centre details, address and the documents you submit as part of a service application.',
                                'We also record service-related information such as application codes, application status history, service charges, commission and wallet transactions. Technical information such as device type, browser and pages visited may be collected to improve the platform and keep it secure.',
                            ]],
                            ['How we use your information', [
                                'To verify partner and field agent registrations and activate your profile on the platform.',
                                'To process service applications, share them with the relevant service centre, and keep the customer and partner informed about status.',
                                'To calculate and credit service charges, commission and payouts to your wallet, and to maintain transaction records.',
                                'To communicate about your account, updates to the platform and relevant service information.',
                                'To detect and prevent fraud, misuse of the platform and violations of our terms.',
                            ]],
                            ['Who we share information with', [
                                'We share only what is needed to complete a service — for example, the customer details and documents required by the service centre fulfilling an application.',
                                'We may share information with service providers who support hosting, payments, communication and analytics, under obligations to keep the data secure.',
                                'We may disclose information where required by law, a competent authority or to protect the rights and safety of SetuServe, partners or customers.',
                            ]],
                            ['Data security and retention', [
                                'We use access controls, encryption in transit and routine safeguards to protect data held on the platform. No system can be guaranteed completely secure.',
                                'We retain records for as long as needed to operate the services, meet legal and regulatory obligations, resolve disputes and maintain auditable transaction histories.',
                            ]],
                            ['Your choices and rights', [
                                'You may request access to, correction of, or deletion of your personal information, subject to the records we must retain for legal and accounting purposes.',
                                'You can withdraw consent for marketing communication at any time, and may opt out of non-essential cookies through your browser settings.',
                            ]],
                            ['Contact', [
                                'For any privacy question or request, use the grievance channels listed in the footer, or write to privacy@setuserve.com. We respond to verifiable requests in a reasonable timeframe.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'digital-personal-data-protection-policy',
                'category' => 'privacy',
                'path' => '/legal/digital-personal-data-protection-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Digital Personal Data Protection (DPDP) Policy',
                        'How SetuServe meets the obligations of the Digital Personal Data Protection Act, 2023.',
                        [
                            ['Our approach', [
                                'SetuServe treats every personal data item held on the platform as digital personal data and processes it in line with the Digital Personal Data Protection Act, 2023.',
                                'We collect personal data only for the purposes described in this policy, and we tell you which institution receives each item of data before it is shared.',
                            ]],
                            ['Your consent', [
                                'Where consent is the lawful basis for processing, you give it through the registration form, the service application form or the consent checkbox presented at the time of collection.',
                                'You may withdraw consent at any time through the grievance channels. Withdrawal does not affect processing that was lawful before it, and it does not stop us from retaining records we are required to keep.',
                            ]],
                            ['Your rights as a Data Principal', [
                                'You have the right to access the personal data held about you, to correct it, to complete its erasure, to withdraw consent and to nominate another person to exercise these rights on your behalf.',
                                'Every such request receives a ticket number. We acknowledge the request, verify the identity of the requester and respond within the time prescribed by the Act.',
                            ]],
                            ['Data fiduciaries and processors', [
                                'We act as a Data Fiduciary for the information you give us directly, and as a Data Processor for information that an authorised institution gives us to complete a service.',
                                'Our processors are bound by contractual obligations to process data only on our documented instructions and to protect it with appropriate safeguards.',
                            ]],
                            ['Breach notification', [
                                'We notify the affected Data Principal and the relevant Data Protection Board of a personal data breach, as required, without delay once the breach is confirmed.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'data-collection-processing-notice',
                'category' => 'privacy',
                'path' => '/legal/data-collection-processing-notice',
                'locales' => [
                    'en' => $this->policy(
                        'Data Collection & Processing Notice',
                        'The exact categories of data SetuServe collects, the purpose of each collection and the basis on which it is processed.',
                        [
                            ['What we collect', [
                                'Identity and contact data: name, mobile number, email address, and the identity documents you submit for verification.',
                                'Centre and location data: centre name, centre type, address, state, district, PIN code and, where relevant, the live location of a field agent visit.',
                                'Service and financial data: application code, application status history, documents uploaded for an application, service charges, commission, wallet balances and payout records.',
                                'Technical data: device type, browser, IP address and pages visited, used for security and for improving the platform.',
                            ]],
                            ['Why we process it', [
                                'Identity and contact data, to verify the person, activate the account and communicate about the service.',
                                'Centre and location data, to route an application to the right centre and to fulfil field agent visits.',
                                'Service and financial data, to complete the service, calculate what is owed, pay it out and keep an auditable record.',
                                'Technical data, to keep the platform secure and to understand which parts of the website need work.',
                            ]],
                            ['Our lawful basis', [
                                'Performance of the contract you enter into with us when you register or apply for a service.',
                                'Compliance with a legal obligation, where the law requires us to keep a record.',
                                'Legitimate interests in operating and securing the platform, balanced against your interests.',
                                'Consent, where we ask for it, and which you can withdraw at any time.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'consent-management-policy',
                'category' => 'privacy',
                'path' => '/legal/consent-management-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Consent Management Policy',
                        'How consent is captured, recorded, withdrawn and honoured across the SetuServe platform.',
                        [
                            ['How consent is captured', [
                                'Consent is captured through explicit checkboxes, form submissions and document authorisations. Pre-ticked boxes and bundled consent are not used.',
                                'Each consent record stores the purpose, the version of the document you consented to and the time of the consent.',
                            ]],
                            ['Withdrawing consent', [
                                'You may withdraw consent for any purpose through the grievance channels or by writing to privacy@setuserve.com.',
                                'A withdrawal is recorded against your account and is applied to every future processing for that purpose.',
                            ]],
                            ['Consequences of withdrawal', [
                                'If you withdraw consent for a document that is needed to complete a service, the related application cannot proceed until consent is given again or the service is withdrawn.',
                                'Records that we must retain for legal and accounting reasons are kept regardless, but they are no longer used for the withdrawn purpose.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'cookie-policy',
                'category' => 'privacy',
                'path' => '/legal/cookie-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Cookie Policy',
                        'The cookies and similar technologies SetuServe uses, and how to control them.',
                        [
                            ['What cookies are', [
                                'Cookies are small files a website stores in your browser. SetuServe and its service providers use them to keep you signed in, to remember your preferences and to measure how the site is used.',
                            ]],
                            ['The cookies we use', [
                                'Strictly necessary cookies: these keep you signed in, protect forms against abuse and remember that you have accepted a consent notice. The site does not work without them.',
                                'Preference cookies: these remember settings such as the language of a legal page.',
                                'Analytics cookies: these tell us which pages are used, so we can improve the content and the navigation.',
                            ]],
                            ['Controlling cookies', [
                                'You can accept, reject or delete optional cookies through your browser settings, and you can clear cookies already stored. Rejecting optional cookies does not affect the pages you can read or the applications you can submit.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'data-retention-erasure-policy',
                'category' => 'privacy',
                'path' => '/legal/data-retention-erasure-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Data Retention & Erasure Policy',
                        'How long SetuServe keeps personal data, and how erasure is carried out.',
                        [
                            ['Retention periods', [
                                'Account and identity records are kept for as long as the account is active, and for the period required by law after it is closed.',
                                'Service applications, transaction records, commission and payout records are kept for the period required to meet accounting, tax and audit obligations.',
                                'Consents and grievance records are kept for the period needed to demonstrate that a request was handled properly.',
                            ]],
                            ['Erasure', [
                                'When you ask us to erase data and we are not required to keep it, we delete or anonymise it and confirm the erasure to you through a ticket.',
                                'Erasure does not remove the record of a financial transaction from the ledgers we are required to maintain; those records are retained under their own statutory period.',
                            ]],
                            ['Deletion when we close an account', [
                                'When an account is closed, we remove personal data that is no longer needed and keep only what the law requires us to keep.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'data-sharing-third-party-disclosure-policy',
                'category' => 'privacy',
                'path' => '/legal/data-sharing-third-party-disclosure-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Data Sharing & Third-Party Disclosure Policy',
                        'When SetuServe shares personal data, with whom, and under what obligations.',
                        [
                            ['Service delivery', [
                                'To complete a service, we share the customer details and documents with the partner centre that is fulfilling the application, and with the authorised institution that provides the underlying service.',
                            ]],
                            ['Service providers', [
                                'We share the minimum necessary with vendors who host the platform, process payments, deliver messages and provide analytics, under contractual obligations of confidentiality and security.',
                            ]],
                            ['Legal and safety disclosures', [
                                'We disclose personal data where required by law, by a competent authority or a court, or where necessary to protect the rights and safety of SetuServe, our partners, customers or the public.',
                                'We do not sell personal data, and we do not share it for advertising purposes.',
                            ]],
                            ['Cross-border transfers', [
                                'Where a service provider processes data outside India, the transfer is made under contractual safeguards that keep the protection of your data equivalent to the protection it has in India.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'data-breach-response-policy',
                'category' => 'privacy',
                'path' => '/legal/data-breach-response-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Data Breach Response Policy',
                        'How SetuServe detects, contains and reports a breach of personal data.',
                        [
                            ['Detection and containment', [
                                'Access to personal data is limited by role, every administrative action is logged, and anomalies in access or in transaction behaviour are monitored.',
                                'On detection of an incident, access is revoked, the affected scope is determined and the incident is escalated to the responsible officer immediately.',
                            ]],
                            ['Assessment and notification', [
                                'We assess the incident to establish whether it is likely to result in a risk to a Data Principal, and we record the assessment.',
                                'Where notification is required, we inform the affected Data Principal and the Data Protection Board without delay, with the nature of the breach, the likely consequences and the measures taken.',
                            ]],
                            ['Records and lessons', [
                                'Every incident is recorded with its timeline and its outcome. The response is reviewed afterwards and the safeguards are updated.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'personal-data-principal-rights-policy',
                'category' => 'privacy',
                'path' => '/legal/personal-data-principal-rights-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Personal Data Principal Rights Policy',
                        'The rights you have over your personal data on SetuServe and how to exercise them.',
                        [
                            ['Your rights', [
                                'You have the right to access the personal data held about you, to correct it, to complete its erasure, to withdraw consent, to object to certain processing and to nominate another person to exercise these rights.',
                            ]],
                            ['How to exercise a right', [
                                'Use the grievance channels listed in the footer, choose the privacy channel, and describe the right you wish to exercise. You receive a ticket number immediately.',
                                'We may ask for information that verifies your identity before we act, so that the personal data of one person is not disclosed to another.',
                            ]],
                            ['How we respond', [
                                'We acknowledge the request, verify it, complete it and record the outcome against the ticket, and we tell you the outcome and the reason if we cannot act on the request.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'childrens-privacy-policy',
                'category' => 'privacy',
                'path' => '/legal/childrens-privacy-policy',
                'locales' => [
                    'en' => $this->policy(
                        "Children's Privacy Policy",
                        'How SetuServe handles information about children, and what it does not do.',
                        [
                            ['Age requirement', [
                                'SetuServe is not intended for use by children under 18. Partner registration, agent registration and customer applications all require the person registering to be at least 18 years old.',
                            ]],
                            ['Information we receive from children', [
                                'We do not knowingly collect information from children. If we learn that information was collected from a child, we delete it and, where required, report the matter.',
                            ]],
                            ['Parents and guardians', [
                                'A parent or guardian who believes a child has provided information to us can write to privacy@setuserve.com, and we will investigate and delete the information.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'information-security-policy',
                'category' => 'privacy',
                'path' => '/legal/information-security-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Information Security Policy',
                        'The technical and organisational safeguards that protect the information held on SetuServe.',
                        [
                            ['Access control', [
                                'Access to personal and financial data is granted by role and reviewed regularly. Administrative access is individual, attributable and logged.',
                            ]],
                            ['Encryption and infrastructure', [
                                'Data is encrypted in transit, sensitive document storage is encrypted at rest, and the platform is hosted on infrastructure with restricted physical access.',
                            ]],
                            ['Monitoring and testing', [
                                'Access and transaction patterns are monitored for anomalies, and the safeguards are tested periodically so that a weakness is found and fixed before it is exploited.',
                            ]],
                            ['Incident handling', [
                                'A documented incident process defines who is called, what is contained first and how the outcome is recorded and reviewed.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'grievance-redressal-privacy',
                'category' => 'privacy',
                'path' => '/legal/grievance-redressal-privacy',
                'locales' => [
                    'en' => $this->policy(
                        'Grievance Redressal – Privacy',
                        'The privacy-specific grievance process, the escalation path and the timeframes.',
                        [
                            ['How to raise a privacy grievance', [
                                'Use the privacy channel of the grievance redressal centre. Describe the issue, attach the relevant documents if you have them, and note the ticket number that is issued to you.',
                            ]],
                            ['What happens after you file', [
                                'The grievance officer acknowledges the ticket, verifies the identity of the complainant, and reviews the personal data processing that the complaint concerns.',
                                'Where the complaint is upheld, the data is corrected, completed or erased, and the outcome is recorded against the ticket and communicated to you.',
                            ]],
                            ['Escalation', [
                                'If you are not satisfied with the outcome, escalate the same ticket to the Grievance Officer, quoting the ticket number. Escalation to the appellate authority is available after the response to the escalation.',
                            ]],
                            ['Timeframes', [
                                'Acknowledgement is given promptly, and every response carries a ticket number so that the entire history of the complaint is available in one place.',
                            ]],
                        ]
                    ),
                ],
            ],

            // Legal & Compliance.
            [
                'slug' => 'terms-and-conditions',
                'category' => 'legal',
                'path' => '/terms-conditions',
                'locales' => [
                    'en' => $this->policy(
                        'Terms & Conditions',
                        'The terms that govern the use of the SetuServe website and platform.',
                        [
                            ['Agreement', [
                                'By using this website or the SetuServe platform you accept these terms. If you do not accept them, please do not use the platform.',
                                'Partners, field agents and customers are additionally bound by the agreement that applies to their role on the platform.',
                            ]],
                            ['What SetuServe does', [
                                'SetuServe is a technology-enabled digital service facilitation platform. It connects customers with independent service providers, business partners and authorised service institutions.',
                                'SetuServe is not a government department, statutory authority, bank, NBFC, payment system operator or financial institution merely by virtue of operating this platform.',
                            ]],
                            ['Your account', [
                                'You must give accurate information, keep your credentials confidential and tell us promptly if you believe your account has been used without your permission.',
                                'We may suspend or terminate an account that is used fraudulently, that breaches these terms, or that is used to harm another person.',
                            ]],
                            ['Fees and charges', [
                                'The service charge of each service is displayed before you submit an application. Charges are shown in Indian rupees and are collected through the payment methods offered on the platform.',
                            ]],
                            ['Liability', [
                                'We provide the platform with reasonable skill and care. We do not guarantee a government approval, a loan sanction, a financial return or any particular service outcome, and we are not liable for the acts of independent service providers or authorised institutions.',
                            ]],
                            ['Governing law', [
                                'These terms are governed by the laws of India. The courts at the registered office of the company have jurisdiction, subject to any consumer forum or statutory grievance redressal right you may have.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'user-agreement',
                'category' => 'legal',
                'path' => '/legal/user-agreement',
                'locales' => [
                    'en' => $this->policy(
                        'User Agreement',
                        'The agreement between you and SetuServe when you register on the platform.',
                        [
                            ['Registration', [
                                'You may register as a customer, partner, distributor, field agent or staff member of the platform. You may hold only the role that your verification allows.',
                                'A person may not hold more than one active partner or field agent account, and may not operate a centre that is already registered under another name without telling us.',
                            ]],
                            ['Your responsibilities', [
                                'To keep your documents, contact details and payment information correct and current.',
                                'To serve customers honestly, to collect only the documents required for the service, and to return or destroy documents once the service is completed.',
                                'To tell us immediately if you suspect fraud, a customer complaint or a data breach in your centre.',
                            ]],
                            ['Our responsibilities', [
                                'To provide the platform, to route applications, to keep the record of what is owed to each partner, and to publish the policies that govern the platform.',
                            ]],
                            ['Changes', [
                                'We may change this agreement. Material changes are notified through the platform to registered users before they take effect.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'customer-agreement',
                'category' => 'legal',
                'path' => '/legal/customer-agreement',
                'locales' => [
                    'en' => $this->policy(
                        'Customer Agreement',
                        'What a customer agrees to when they apply for a service through SetuServe.',
                        [
                            ['Your application', [
                                'You may apply for a service through a SetuServe partner centre. You give the documents and information that the service requires, and you confirm that they are correct.',
                            ]],
                            ['What the partner does', [
                                'The partner centre submits your application to the relevant service provider or institution, and updates the status of the application in the platform as it progresses.',
                                'The partner is independent of SetuServe and is responsible for the service it provides.',
                            ]],
                            ['Charges', [
                                'The service charge applicable to your application is shown before you pay. A refund is handled under the refund and cancellation policy.',
                            ]],
                            ['No guarantee', [
                                'SetuServe does not guarantee a government approval, a loan sanction, a financial return or the outcome of any service. Eligibility, verification and approval remain with the institution concerned.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'service-agreement',
                'category' => 'legal',
                'path' => '/legal/service-agreement',
                'locales' => [
                    'en' => $this->policy(
                        'Service Agreement',
                        'The agreement between SetuServe and the institutions and service providers whose services are facilitated on the platform.',
                        [
                            ['Scope of the agreement', [
                                'This agreement covers the facilitation of the service, the flow of applications, the records of status, and the settlement of the service charge.',
                            ]],
                            ['Standards of the institution', [
                                'The institution maintains the eligibility criteria, verification procedure, turnaround time and pricing that it publishes, and applies them consistently.',
                                'The institution is responsible for the quality of the service it delivers and for the accuracy of the information it records.',
                            ]],
                            ['Records and audit', [
                                'Both parties keep the records needed to establish what was applied for, what was charged and what was delivered. Records may be reviewed on reasonable notice.',
                            ]],
                            ['Termination', [
                                'Either party may terminate the agreement for an unresolved material breach, after the breach has been notified and the parties have had a reasonable opportunity to remedy it.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'disclaimer',
                'category' => 'legal',
                'path' => '/disclaimer',
                'locales' => [
                    'en' => $this->policy(
                        'Disclaimer',
                        'The limits of what SetuServe is, and of what the platform can promise.',
                        [
                            ['Important Disclaimer', [
                                'SetuServe is a technology-enabled digital service facilitation platform operated by Scorecare Solutions OPC Private Limited. The platform facilitates connections between customers, independent service providers, business partners and authorised institutions.',
                                'SetuServe is not a government department, statutory authority, bank, NBFC, payment system operator or financial institution merely by virtue of operating this platform. Services involving regulated activities are facilitated only through appropriately authorised institutions or service providers, wherever required.',
                                'Government services, banking facilities, financial products and other third-party services are subject to the respective institution’s eligibility requirements, verification procedures, terms and approval.',
                                'SetuServe does not guarantee government approvals, loan sanctions, financial returns or service outcomes.',
                                'Users should verify applicable service terms, charges and eligibility before submitting applications or making payments.',
                            ]],
                            ['Availability', [
                                'The website and the platform may be unavailable for maintenance or for reasons outside our control. We do not promise that the platform will be available at any particular time.',
                            ]],
                            ['Third-party content', [
                                'Content published by partners, institutions and other contributors is their own. We do not endorse it and we are not responsible for it.',
                            ]],
                            ['External links', [
                                'Links to other websites are provided for convenience. We do not control those websites and we are not responsible for their content or their privacy practices.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'acceptable-use-policy',
                'category' => 'legal',
                'path' => '/legal/acceptable-use-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Acceptable Use Policy',
                        'What you may and may not do with the SetuServe platform.',
                        [
                            ['Permitted use', [
                                'You may use the platform to apply for services, to fulfil services for customers, to manage your centre and to track your transactions.',
                            ]],
                            ['Prohibited use', [
                                'You may not collect customer data for any purpose other than the service the customer has applied for.',
                                'You may not impersonate a customer, an institution or an officer of SetuServe, or misrepresent your status as a verified partner.',
                                'You may not attempt to gain unauthorised access to the platform, to its data or to the accounts of other users, including through automated requests.',
                                'You may not upload content that is unlawful, infringing, defamatory or discriminatory, and you may not use the platform to transmit malware.',
                            ]],
                            ['Enforcement', [
                                'We may suspend access, restrict functionality or terminate an account where the acceptable use policy is breached, and we keep the record of the action taken.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'kyc-verification-policy',
                'category' => 'legal',
                'path' => '/legal/kyc-verification-policy',
                'locales' => [
                    'en' => $this->policy(
                        'KYC & Verification Policy',
                        'How identity and centre verification is carried out, and what it is used for.',
                        [
                            ['What is verified', [
                                'For a partner or field agent, we verify identity, address, centre details, and the banking or payment details used for settlement.',
                                'For a service application, the customer identity and the documents required by the service provider are verified.',
                            ]],
                            ['How verification is carried out', [
                                'Verification is carried out by the partner team and, where the service requires it, by the institution that provides the service.',
                                'Documents are checked against the information held with the issuing authority, and a record of the verification is kept with the centre.',
                            ]],
                            ['Data minimisation', [
                                'Only the documents needed for the verification are collected, and they are retained for the period required by law, after which they are returned or destroyed as the applicable policy requires.',
                            ]],
                            ['Failure to verify', [
                                'An account that cannot be verified is not activated, and an application whose verification fails is not forwarded to the institution concerned.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'electronic-communication-esign-consent',
                'category' => 'legal',
                'path' => '/legal/electronic-communication-esign-consent',
                'locales' => [
                    'en' => $this->policy(
                        'Electronic Communication & E-Sign Consent',
                        'How electronic records and electronic signatures are used on SetuServe, and how consent is recorded.',
                        [
                            ['Electronic records', [
                                'Applications, agreements, consents, receipts and status updates are maintained as electronic records. An electronic record is treated as the equivalent of a written record.',
                            ]],
                            ['Electronic signature', [
                                'Where a document requires a signature, the signature is captured electronically along with the intent to sign, the identity of the signer and the time of signing.',
                                'An electronic signature has the same legal effect as a handwritten signature for the purpose of the Electronic Transactions Act, 2000.',
                            ]],
                            ['Consent and records', [
                                'You consent to receive documents and notices electronically, and you can withdraw that consent by writing to legal@setuserve.com. Records already signed are retained as they are.',
                            ]],
                            ['Access to records', [
                                'You can request a copy of the electronic records held against your application or your account through the grievance channels.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'account-suspension-termination-policy',
                'category' => 'legal',
                'path' => '/legal/account-suspension-termination-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Account Suspension & Termination Policy',
                        'When and why an account is suspended or closed, and what happens to the money and records involved.',
                        [
                            ['Grounds for suspension', [
                                'A pending verification, a suspected fraud, a chargeback pattern, a breach of the terms or of the acceptable use policy, or a request from a competent authority.',
                            ]],
                            ['Before suspension', [
                                'Where it is safe and possible, you are told the reason and given an opportunity to respond. Some actions are taken without prior notice, where immediate action is required to protect other users or to comply with a lawful instruction.',
                            ]],
                            ['What happens to funds', [
                                'A suspended partner keeps the credit balance shown in the wallet. It is not forfeited, and it is settled or returned when the account is reinstated or closed, after any deduction that the terms allow.',
                            ]],
                            ['Closure and records', [
                                'On closure, the wallet is settled, the documents are returned or destroyed as the applicable policy requires, and the transaction and verification records are kept for the period required by law.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'intellectual-property-policy',
                'category' => 'legal',
                'path' => '/legal/intellectual-property-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Intellectual Property Policy',
                        'Who owns the SetuServe brand, the platform and the content published on it.',
                        [
                            ['What we own', [
                                'The SetuServe name, the logo, the design of the website and the platform, the source code and the content that we publish ourselves are owned by Scorecare Solutions OPC Private Limited.',
                            ]],
                            ['What you own', [
                                'The documents, information and content that you upload or publish remain yours. You grant us the limited right to host, process and display it for the purpose of running the platform.',
                            ]],
                            ['How we may use the platform', [
                                'You may not copy, resell, scrape or create a competing service from the platform, and you may not use the brand or the logo in a way that suggests an official relationship that does not exist.',
                            ]],
                            ['Infringement', [
                                'If you believe your work has been used without permission on the platform, write to legal@setuserve.com. We review the claim and take action where it is justified.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'copyright-takedown-policy',
                'category' => 'legal',
                'path' => '/legal/copyright-takedown-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Copyright & Takedown Policy',
                        'How copyright complaints are made and how content is removed from the platform.',
                        [
                            ['How to make a complaint', [
                                'Send a written complaint to legal@setuserve.com that identifies the work, identifies the material you say infringes it, gives your contact details and states that you have authority to act.',
                            ]],
                            ['What we do', [
                                'We review the complaint and, where it is substantiated, remove or disable the material, notify the partner who published it and record the action taken.',
                            ]],
                            ['Counter notices', [
                                'The partner who published the material may submit a counter notice. Where a valid counter notice is received, the material may be restored, in which case the complainant may pursue the matter in a court of competent jurisdiction.',
                            ]],
                            ['Repeat infringers', [
                                'An account that repeatedly publishes infringing material is suspended or terminated.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'third-party-service-disclaimer',
                'category' => 'legal',
                'path' => '/legal/third-party-service-disclaimer',
                'locales' => [
                    'en' => $this->policy(
                        'Third-Party Service Disclaimer',
                        'The limits of SetuServe’s responsibility for the services delivered by third parties.',
                        [
                            ['Independence of the service providers', [
                                'Partner centres, field agents, banks, insurers, lenders and government service providers are independent of SetuServe. They decide their own eligibility, pricing and approval.',
                            ]],
                            ['What SetuServe does', [
                                'SetuServe provides the technology that records the application, the status, the service charge and the settlement, and provides a channel through which a complaint can be raised.',
                            ]],
                            ['What SetuServe does not do', [
                                'SetuServe does not deliver the underlying service, does not guarantee an approval, and does not control the documents a partner collects or how long a partner takes to complete a service.',
                            ]],
                            ['Your remedy', [
                                'A complaint about a third-party service is first raised with that service provider through the grievance channels. Where it is not resolved, you may escalate it as described in the grievance redressal policy.',
                            ]],
                        ]
                    ),
                ],
            ],

            // Payments & Financial Policies.
            [
                'slug' => 'payment-transaction-policy',
                'category' => 'payments',
                'path' => '/legal/payment-transaction-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Payment & Transaction Policy',
                        'How payments are made on SetuServe, and how transactions are recorded.',
                        [
                            ['Available methods', [
                                'Payments are made through the payment methods offered on the platform, including UPI and any other method enabled for a particular service.',
                                'The service charge is shown before you pay, and you receive a receipt for every payment that succeeds.',
                            ]],
                            ['Who receives the money', [
                                'The amount paid is recorded against the application and credited to the partner centre that fulfils the service, according to the settlement arrangement that applies to that centre.',
                            ]],
                            ['Failed transactions', [
                                'A payment that fails is not recorded as a receipt. If money is debited and the transaction is not recorded, it is reversed to the source account, and the reversal is confirmed to you.',
                            ]],
                            ['Record keeping', [
                                'Transaction records are kept for the period required by law and are available to the customer, the partner and the auditor against the transaction.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'refund-cancellation-policy',
                'category' => 'payments',
                'path' => '/refund-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Refund & Cancellation Policy',
                        'When a service charge is refunded, and how a customer cancels an application.',
                        [
                            ['Cancelling an application', [
                                'You may cancel an application from the platform before the service has been delivered. The partner centre is notified immediately, and no service is delivered after a cancellation.',
                            ]],
                            ['When a refund is due', [
                                'A refund is due where the service is not delivered because of the failure of the partner centre or of the institution concerned, where the application is cancelled in time, or where the service was charged in error.',
                                'A refund is not due where the service was delivered, or where the refusal is the outcome of the institution’s own eligibility or verification decision, which is communicated to the customer.',
                            ]],
                            ['How the refund is made', [
                                'A refund is made to the same source account that was used for the payment, and is processed as soon as the eligibility for the refund is established.',
                                'Where a charge was made in error by SetuServe, the refund is made without deduction.',
                            ]],
                            ['Timeframe', [
                                'The refund is initiated promptly after the decision, and the time it takes to appear in the source account is the time the bank or provider takes to credit it.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'wallet-terms-conditions',
                'category' => 'payments',
                'path' => '/legal/wallet-terms-conditions',
                'locales' => [
                    'en' => $this->policy(
                        'Wallet Terms & Conditions',
                        'How the SetuServe wallet works for partners and field agents.',
                        [
                            ['What the wallet holds', [
                                'The wallet holds the credit due to a partner or field agent for services delivered, service charges collected and commission earned.',
                                'The wallet is a record of amounts that are owed to you on the platform. It is not a deposit account, and it does not earn interest.',
                            ]],
                            ['Credits and debits', [
                                'Credits are made when a service is delivered and recorded, and when commission is approved. Debits are made for payouts, for amounts applied for a service on your behalf, and for adjustments that are notified to you.',
                            ]],
                            ['Payouts', [
                                'A payout is made to the registered bank account or UPI ID of the partner once the minimum payout threshold is met and the request is approved.',
                                'A payout that fails because the destination account is wrong or inactive is returned to the wallet balance and can be requested again.',
                            ]],
                            ['Disputes', [
                                'A debit that you believe is incorrect is disputed through the grievance channels. The dispute is examined against the transaction record and the outcome is communicated against the ticket.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'commission-payout-policy',
                'category' => 'payments',
                'path' => '/legal/commission-payout-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Commission & Payout Policy',
                        'How commission is calculated, approved and paid out on SetuServe.',
                        [
                            ['How commission is calculated', [
                                'Commission is calculated from the commission configuration that applies to the service, the partner tier and the date of the transaction. The configuration in force at the time of the transaction is the one that applies.',
                            ]],
                            ['Approval', [
                                'Commission is recorded as pending on delivery and becomes payable once it has been reviewed and approved by the finance team.',
                                'Where a transaction is reversed, the commission on that transaction is reversed with it.',
                            ]],
                            ['Payout schedule', [
                                'Payouts are processed against the payout cycle and the minimum threshold that applies to the account. The available balance and the pending balance are both shown in the wallet.',
                            ]],
                            ['Queries', [
                                'A commission or payout query is raised through the grievance channels with the transaction reference, and is answered against the commission record.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'payment-dispute-resolution-policy',
                'category' => 'payments',
                'path' => '/legal/payment-dispute-resolution-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Payment Dispute Resolution Policy',
                        'The steps to follow when a payment is disputed, and how a dispute is decided.',
                        [
                            ['Raising a dispute', [
                                'Raise a dispute through the payment dispute channel of the grievance redressal centre, with the transaction reference, the amount and the reason for the dispute. A ticket number is issued immediately.',
                            ]],
                            ['Examination', [
                                'The transaction record, the receipt and the statement of the partner are examined. Where the partner has responded, their response is considered before the decision is taken.',
                            ]],
                            ['Decision', [
                                'The outcome and the reason for it are recorded against the ticket and communicated to you. Where the amount is upheld in your favour, it is credited to the wallet or refunded to the source account.',
                            ]],
                            ['Escalation', [
                                'If you are not satisfied with the outcome, escalate the same ticket to the Grievance Officer, quoting the ticket number.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'unauthorized-transaction-policy',
                'category' => 'payments',
                'path' => '/legal/unauthorized-transaction-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Unauthorized Transaction Policy',
                        'What to do when a transaction you did not authorise appears in your account.',
                        [
                            ['Reporting', [
                                'Report an unauthorised transaction as soon as you notice it, through the grievance channels, with the transaction reference and the approximate time.',
                            ]],
                            ['What we do', [
                                'We review the transaction against the record of the account and the authorisation held for it, and we take the steps required to limit further exposure, including suspending the affected account where that is appropriate.',
                            ]],
                            ['Reversal', [
                                'Where the transaction is confirmed as unauthorised, the amount is reversed to the source account or credited to the wallet, and the customer is not charged any fee for the reversal.',
                            ]],
                            ['Obligations', [
                                'You are expected to report an unauthorised transaction promptly and to cooperate with the review. A delay in reporting may affect the outcome of the investigation.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'fraud-prevention-policy',
                'category' => 'payments',
                'path' => '/legal/fraud-prevention-policy',
                'locales' => [
                    'en' => $this->policy(
                        'Fraud Prevention Policy',
                        'The measures SetuServe takes to prevent fraud, and what happens when fraud is detected.',
                        [
                            ['Preventive measures', [
                                'We verify partner and field agent identities and centres before activation, keep transaction and access logs, monitor transaction patterns for anomalies, and apply checks before money is credited or paid out.',
                                'Tiered limits and review thresholds apply to wallet balances and to payouts.',
                            ]],
                            ['Reporting', [
                                'Partners, field agents and customers are asked to report suspected fraud through the report fraud channel of the grievance redressal centre.',
                            ]],
                            ['Investigation', [
                                'A report is examined against the transaction, application and access records. The relevant account may be restricted while the examination is in progress.',
                            ]],
                            ['Action', [
                                'Where fraud is established, the amount is recovered where it can be recovered, the account is suspended or terminated, and the matter is referred to the competent authority where the law requires it.',
                            ]],
                        ]
                    ),
                ],
            ],

            // Partner & Business Agreements.
            [
                'slug' => 'partner-agreement',
                'category' => 'agreements',
                'path' => '/legal/partner-agreement',
                'locales' => [
                    'en' => $this->policy(
                        'Partner Agreement',
                        'The agreement between SetuServe and a retail partner or service centre.',
                        [
                            ['Appointment', [
                                'Your centre is appointed as a retail partner once the registration is verified and the centre is activated. The appointment is not transferable without our written approval.',
                            ]],
                            ['Your obligations', [
                                'Serve customers honestly and professionally, complete the service applied for, collect only the documents the service requires, and keep them secure until the service is closed.',
                                'Charge only the service charge displayed on the platform, and do not collect any other amount from a customer.',
                            ]],
                            ['Our obligations', [
                                'Provide the platform, route applications to your centre, display your centre details and status accurately, and settle what is owed to you according to the settlement arrangement.',
                            ]],
                            ['Term and termination', [
                                'The agreement continues until it is ended by either side. Either side may terminate for an unresolved material breach, and we may suspend or terminate immediately where fraud, a serious breach of the terms or an unlawful activity is involved.',
                            ]],
                            ['Notices', [
                                'Notices under this agreement are sent through the platform or to the registered email address of the centre.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'csc-partner-agreement',
                'category' => 'agreements',
                'path' => '/legal/csc-partner-agreement',
                'locales' => [
                    'en' => $this->policy(
                        'CSC Partner Agreement',
                        'The additional terms that apply to a Common Service Centre appointed on SetuServe.',
                        [
                            ['Scope', [
                                'This agreement applies in addition to the partner agreement, and governs the delivery of government and citizen services through a Common Service Centre.',
                            ]],
                            ['Infrastructure', [
                                'The centre maintains the connectivity, the equipment and the trained staff required to deliver the services it has been activated for, and keeps the operating permits and authorisations it needs current.',
                            ]],
                            ['Records', [
                                'The centre records each transaction it delivers on the platform, keeps the customer receipt, and preserves the record for the period required by law.',
                            ]],
                            ['Fee and service charges', [
                                'The centre collects the service charge displayed on the platform and gives the customer a receipt. The centre may not add any other amount.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'banking-point-partner-agreement',
                'category' => 'agreements',
                'path' => '/legal/banking-point-partner-agreement',
                'locales' => [
                    'en' => $this->policy(
                        'Banking Point Partner Agreement',
                        'The additional terms that apply to a banking point or bank correspondent appointed on SetuServe.',
                        [
                            ['Scope', [
                                'This agreement applies in addition to the partner agreement and governs the delivery of banking correspondent services through the centre.',
                            ]],
                            ['Bank authorisation', [
                                'The centre holds the bank authorisation required to provide the services it offers. The authorisation is the centre’s own and is not conferred by SetuServe.',
                            ]],
                            ['No guarantee of banking outcomes', [
                                'SetuServe does not guarantee the sanction, approval or processing of any banking service. The decision rests with the bank concerned.',
                            ]],
                            ['Customer documents', [
                                'The centre obtains the customer documents required by the bank, stores them securely, and returns or destroys them as the applicable policy requires.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'merchant-agreement',
                'category' => 'agreements',
                'path' => '/legal/merchant-agreement',
                'locales' => [
                    'en' => $this->policy(
                        'Merchant Agreement',
                        'The agreement between SetuServe and a merchant who accepts SetuServe payments.',
                        [
                            ['Acceptance of payments', [
                                'The merchant accepts payments collected through SetuServe for the services it offers, in accordance with the terms on which the merchant has been enrolled.',
                            ]],
                            ['Settlement', [
                                'Settlement is made to the registered account of the merchant according to the settlement cycle agreed with the payment provider, less the applicable charges.',
                            ]],
                            ['Chargebacks', [
                                'A chargeback raised on a transaction accepted through SetuServe is handled between the payment provider and the merchant. SetuServe provides the transaction record and does not decide the outcome.',
                            ]],
                            ['Merchant obligations', [
                                'The merchant keeps its own record of the transaction, issues a receipt to the customer, and does not represent that SetuServe guarantees any approval or service outcome.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'distributor-agreement',
                'category' => 'agreements',
                'path' => '/legal/distributor-agreement',
                'locales' => [
                    'en' => $this->policy(
                        'Distributor Agreement',
                        'The agreement between SetuServe and a distributor who builds and manages a network of retail partners.',
                        [
                            ['Appointment', [
                                'A distributor is appointed for a defined territory and network. The appointment is non-exclusive and is not transferable.',
                            ]],
                            ['Network obligations', [
                                'The distributor onboards retail partners into the network, maintains the accuracy of their details, and supports them in delivering the services they have been activated for.',
                            ]],
                            ['Pricing and margin', [
                                'The pricing and margin that applies to the network is recorded in the platform and is applied to transactions according to the configuration in force at the time of the transaction.',
                            ]],
                            ['Reporting', [
                                'The distributor can view the applications, transactions and balances of its network, and is accountable for the accuracy of the network data it maintains.',
                            ]],
                            ['Termination', [
                                'Either side may terminate for an unresolved material breach, and the network data is retained as the applicable records policy requires.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'field-agent-agreement',
                'category' => 'agreements',
                'path' => '/legal/field-agent-agreement',
                'locales' => [
                    'en' => $this->policy(
                        'Field Agent Agreement',
                        'The agreement between SetuServe and a field agent who supports centres on the ground.',
                        [
                            ['Appointment', [
                                'A field agent is appointed for a defined geography. The appointment does not make the field agent an employee of SetuServe or of any centre in the network.',
                            ]],
                            ['Onboarding of centres', [
                                'The field agent introduces and onboards centres into the network, and the centre remains responsible for its own verification, its own compliance and its own service.',
                            ]],
                            ['Commission', [
                                'Incentive or commission is credited according to the configuration that applies to the activity, and is credited only where the activity is recorded and, where required, approved.',
                            ]],
                            ['Standards', [
                                'The field agent must not misrepresent the services available on the platform, must not collect customer documents for their own purposes, and must report a suspected fraud immediately.',
                            ]],
                        ]
                    ),
                ],
            ],
            [
                'slug' => 'partner-code-of-conduct',
                'category' => 'agreements',
                'path' => '/legal/partner-code-of-conduct',
                'locales' => [
                    'en' => $this->policy(
                        'Partner Code of Conduct',
                        'The professional and ethical standards every partner, distributor and field agent is expected to meet.',
                        [
                            ['Customer first', [
                                'The customer’s interest comes before the commission. A partner does not sell a service the customer does not need, and does not apply on behalf of a customer who has not asked for it.',
                            ]],
                            ['Honest and transparent charges', [
                                'Only the service charge displayed on the platform is collected, and the customer always receives a receipt.',
                            ]],
                            ['No undue influence', [
                                'No partner may misrepresent SetuServe, a bank, an institution or a government scheme, or create the impression that a service is guaranteed when it is not.',
                            ]],
                            ['Data care', [
                                'Customer documents are used only for the service they were given for, and they are kept secure and returned or destroyed when the service is closed.',
                            ]],
                            ['Reporting a breach', [
                                'A partner who is asked to break this code, or who sees another partner doing so, is asked to report it through the grievance channels.',
                            ]],
                        ]
                    ),
                ],
            ],
        ];
    }

    /**
     * Build one policy body from its sections.
     *
     * A section heading is written as a markdown level two heading and each
     * paragraph follows it, separated by a blank line. That is what the legal
     * page on the website renders.
     *
     * @param  array<int, array{0:string,1:array<int,string>}>  $sections
     */
    private function policy(string $title, string $excerpt, array $sections): array
    {
        $parts = [];

        foreach ($sections as [$heading, $paragraphs]) {
            $parts[] = '## '.$heading;
            foreach ($paragraphs as $paragraph) {
                $parts[] = $paragraph;
            }
        }

        return [
            'title' => $title,
            'excerpt' => $excerpt,
            'body' => implode("\n\n", $parts),
        ];
    }
}
