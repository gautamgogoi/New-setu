@extends('setup.layout')

@section('title', 'Step 3 of 6 - Install the database')

@section('content')
    @include('setup._steps', ['current' => 'installed'])

    <div class="card">
        <h2>Install the database</h2>
        <p class="sub">
            SetuServe runs its own migrations to create every table, index and foreign key it needs,
            then inserts the default roles, permissions, service catalogue and system settings.
            No sample users, wallets or transactions are created.
        </p>

        @if ($existing['installed'])
            <div class="alert info">
                <strong>This database already contains data.</strong>
                {{ $existing['tables'] }} table(s) and {{ $existing['users'] }} user(s) were detected.
                Nothing is ever dropped automatically. To continue, tick the box and type the database
                name exactly as shown: <code>{{ config('database.connections.mysql.database') }}</code>
            </div>

            <form method="POST" action="{{ route('setup.install.run') }}">
                @csrf

                <div class="field">
                    <label style="display:flex; gap:10px; align-items:flex-start; font-weight:500;">
                        <input type="checkbox" name="confirm_existing" value="1" style="width:auto; margin-top:4px;" required>
                        <span>I understand this database already contains an installation and I want the missing migrations to be applied.</span>
                    </label>
                </div>

                <div class="field">
                    <label for="confirm_database">Type the database name to confirm</label>
                    <input type="text" id="confirm_database" name="confirm_database" placeholder="{{ config('database.connections.mysql.database') }}" required>
                </div>

                <div class="actions">
                    <button type="submit">Run the installation</button>
                </div>
            </form>
        @else
            <div class="alert ok">
                The database is empty. SetuServe can install the full schema now.
            </div>

            <form method="POST" action="{{ route('setup.install.run') }}">
                @csrf
                <div class="actions">
                    <button type="submit">Run the installation</button>
                </div>
            </form>
        @endif
    </div>

    @if (count($migrations) > 0)
        <div class="card">
            <h2>Migrations</h2>
            <p class="sub">These are the migrations that will be applied to the database.</p>

            <table>
                <thead>
                    <tr>
                        <th style="width:70%">Migration</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach ($migrations as $migration)
                        <tr>
                            <td class="muted">{{ $migration['migration'] }}</td>
                            <td>
                                <span class="pill {{ $migration['ran'] ? 'pass' : 'warning' }}">
                                    {{ $migration['ran'] ? 'ALREADY RUN' : 'PENDING' }}
                                </span>
                            </td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
    @endif
@endsection
