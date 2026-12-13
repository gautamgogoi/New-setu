@extends('setup.layout')

@section('title', 'Installation complete')

@section('content')
    <div class="card">
        <h2>SetuServe is installed</h2>
        <p class="sub">
            The installation finished successfully and the <code>/setup</code> installer is now locked.
            Delete nothing else, and keep the <code>storage</code> directory writable.
        </p>

        <div class="alert ok">
            Super administrator created, database migrated and the application key generated.
        </div>

        <div class="actions">
            <a class="btn" href="{{ $app_url ?: 'https://setuserve.com' }}">Open SetuServe</a>
            <a class="btn" href="{{ ($app_url ?: 'https://setuserve.com').'/login' }}">Go to the login page</a>
        </div>

        <h2 style="font-size:16px; margin-top:26px;">Next steps on the server</h2>
        <ol class="muted" style="padding-left:18px;">
            <li>Make sure the scheduler runs every minute: <code>* * * * * cd {{ base_path() }} &amp;&amp; php artisan schedule:run &gt;&gt; /dev/null 2&gt;&amp;1</code></li>
            <li>Make sure the queue worker runs: <code>php artisan queue:work --tries=3</code></li>
            <li>Keep <code>storage/</code> and <code>bootstrap/cache/</code> writable by the PHP user.</li>
            <li>Never commit or share the <code>.env</code> file.</li>
        </ol>
    </div>
@endsection
