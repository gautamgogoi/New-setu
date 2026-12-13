@extends('setup.layout')

@section('title', 'Step 2 of 6 - Database configuration')

@section('content')
    @include('setup._steps', ['current' => 'database'])

    <div class="card">
        <h2>Database configuration</h2>
        <p class="sub">
            Enter the MySQL or MariaDB credentials for this installation. The password is written to the
            server's <code>.env</code> file only and is never shown again.
        </p>

        <form method="POST" action="{{ route('setup.database.save') }}" id="db-form">
            @csrf

            <div class="field">
                <label for="db_host">Database host</label>
                <input type="text" id="db_host" name="db_host" value="{{ old('db_host', $current['host']) }}" required>
                <div class="hint">Usually <code>127.0.0.1</code> or <code>localhost</code> on the same server.</div>
            </div>

            <div class="row">
                <div class="field">
                    <label for="db_database">Database name</label>
                    <input type="text" id="db_database" name="db_database" value="{{ old('db_database', $current['database']) }}" required>
                    <div class="hint">The database must already exist.</div>
                </div>
                <div class="field">
                    <label for="db_port">Port</label>
                    <input type="number" id="db_port" name="db_port" value="{{ old('db_port', $current['port']) }}" min="1" max="65535" required>
                </div>
            </div>

            <div class="field">
                <label for="db_username">Database user</label>
                <input type="text" id="db_username" name="db_username" value="{{ old('db_username', $current['username']) }}" required>
            </div>

            <div class="field">
                <label for="db_password">Database password</label>
                <input type="password" id="db_password" name="db_password" autocomplete="new-password">
                <div class="hint">
                    @if ($current['has_password'])
                        A password is already stored for this installation. Leave the field empty to keep it.
                    @else
                        The password of the MySQL user.
                    @endif
                </div>
            </div>

            <div class="actions">
                <button type="button" class="secondary" id="test-connection">Test database connection</button>
                <button type="submit">Save and continue</button>
            </div>
        </form>

        <div id="test-result" style="margin-top:14px;"></div>
    </div>

    <script>
        (function () {
            var button = document.getElementById('test-connection');
            var result = document.getElementById('test-result');
            var form = document.getElementById('db-form');

            button.addEventListener('click', function () {
                var payload = {
                    db_host: document.getElementById('db_host').value,
                    db_port: document.getElementById('db_port').value,
                    db_database: document.getElementById('db_database').value,
                    db_username: document.getElementById('db_username').value,
                    db_password: document.getElementById('db_password').value,
                    _token: form.querySelector('input[name=_token]').value
                };

                button.disabled = true;
                result.innerHTML = '<div class="alert info" style="margin:0;">Testing the connection...</div>';

                fetch(form.getAttribute('action') + '/test', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'X-Requested-With': 'XMLHttpRequest'
                    },
                    body: JSON.stringify(payload)
                })
                    .then(function (response) { return response.json(); })
                    .then(function (data) {
                        result.innerHTML = '<div class="alert ' + (data.ok ? 'ok' : 'error') + '" style="margin:0;">'
                            + (data.ok ? 'Connection successful' : 'Connection failed')
                            + (data.server_version ? ' (server ' + data.server_version + ')' : '')
                            + '. ' + (data.message || '') + '</div>';
                    })
                    .catch(function () {
                        result.innerHTML = '<div class="alert error" style="margin:0;">The connection test could not be completed.</div>';
                    })
                    .finally(function () { button.disabled = false; });
            });
        })();
    </script>
@endsection
