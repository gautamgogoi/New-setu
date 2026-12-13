@extends('setup.layout')

@section('title', 'Step 5 of 6 - Application configuration')

@section('content')
    @include('setup._steps', ['current' => 'configuration'])

    <div class="card">
        <h2>Application configuration</h2>
        <p class="sub">These values are written to the server's <code>.env</code> file and take effect immediately.</p>

        <form method="POST" action="{{ route('setup.configuration.save') }}">
            @csrf

            <div class="row">
                <div class="field">
                    <label for="app_name">Application name</label>
                    <input type="text" id="app_name" name="app_name" value="{{ old('app_name', $current['app_name']) }}" required>
                </div>
                <div class="field">
                    <label for="app_timezone">Timezone</label>
                    <input type="text" id="app_timezone" name="app_timezone" value="{{ old('app_timezone', $current['app_timezone']) }}" required>
                </div>
            </div>

            <div class="field">
                <label for="app_url">Application URL</label>
                <input type="url" id="app_url" name="app_url" value="{{ old('app_url', $current['app_url']) }}" required>
                <div class="hint">The public address of this installation, including the scheme.</div>
            </div>

            <div class="field">
                <label for="frontend_url">Frontend URL</label>
                <input type="url" id="frontend_url" name="frontend_url" value="{{ old('frontend_url', $current['frontend_url']) }}" required>
                <div class="hint">Where the customer-facing website is served from.</div>
            </div>

            <div class="row">
                <div class="field">
                    <label for="session_driver">Session driver</label>
                    <select id="session_driver" name="session_driver">
                        <option value="database" @selected($current['session_driver'] === 'database')>Database</option>
                        <option value="file" @selected($current['session_driver'] === 'file')>File</option>
                    </select>
                </div>
                <div class="field">
                    <label for="cache_store">Cache store</label>
                    <select id="cache_store" name="cache_store">
                        <option value="database" @selected($current['cache_store'] === 'database')>Database</option>
                        <option value="file" @selected($current['cache_store'] === 'file')>File</option>
                    </select>
                </div>
            </div>

            <div class="row">
                <div class="field">
                    <label for="queue_connection">Queue connection</label>
                    <select id="queue_connection" name="queue_connection">
                        <option value="database" @selected($current['queue_connection'] === 'database')>Database</option>
                        <option value="sync" @selected($current['queue_connection'] === 'sync')>Synchronous</option>
                    </select>
                </div>
                <div class="field">
                    <label for="filesystem_disk">Uploaded file storage</label>
                    <select id="filesystem_disk" name="filesystem_disk">
                        <option value="public" @selected($current['filesystem_disk'] === 'public')>Public (storage/app/public)</option>
                        <option value="private" @selected($current['filesystem_disk'] === 'private')>Private (storage/app/private)</option>
                        <option value="local" @selected($current['filesystem_disk'] === 'local')>Local (storage/app)</option>
                    </select>
                </div>
            </div>

            <h2 style="font-size:16px; margin-top:24px;">Email (optional)</h2>
            <p class="sub">Used for password reset links and notifications. Leave it on "log" to disable sending mail.</p>

            <div class="row">
                <div class="field">
                    <label for="mail_mailer">Mailer</label>
                    <select id="mail_mailer" name="mail_mailer">
                        <option value="smtp" @selected($current['mail_mailer'] === 'smtp')>SMTP</option>
                        <option value="log" @selected($current['mail_mailer'] === 'log')>Log only</option>
                    </select>
                </div>
                <div class="field">
                    <label for="mail_port">SMTP port</label>
                    <input type="number" id="mail_port" name="mail_port" value="{{ old('mail_port', $current['mail_port']) }}" min="1" max="65535">
                </div>
            </div>

            <div class="field">
                <label for="mail_host">SMTP host</label>
                <input type="text" id="mail_host" name="mail_host" value="{{ old('mail_host', $current['mail_host']) }}">
            </div>

            <div class="row">
                <div class="field">
                    <label for="mail_username">SMTP username</label>
                    <input type="text" id="mail_username" name="mail_username" value="{{ old('mail_username', $current['mail_username']) }}" autocomplete="off">
                </div>
                <div class="field">
                    <label for="mail_password">SMTP password</label>
                    <input type="password" id="mail_password" name="mail_password" autocomplete="new-password">
                </div>
            </div>

            <div class="field">
                <label for="mail_from_address">From address</label>
                <input type="email" id="mail_from_address" name="mail_from_address" value="{{ old('mail_from_address', $current['mail_from_address']) }}" required>
            </div>

            <div class="alert info">
                @if ($current['has_app_key'])
                    The application key is already configured and will be kept.
                @else
                    A new application key will be generated and stored securely.
                @endif
            </div>

            <div class="actions">
                <button type="submit">Save configuration and continue</button>
            </div>
        </form>
    </div>
@endsection
