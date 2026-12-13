@extends('setup.layout')

@section('title', 'Already installed')

@section('content')
    <div class="card">
        <h2>SetuServe is already installed</h2>
        <p class="sub">
            The installation marker exists, so the setup assistant is disabled. This protects the
            live installation from being overwritten.
        </p>

        <div class="alert ok">
            Nothing was changed. Sign in with the super administrator account that you created during the installation.
        </div>

        <div class="actions">
            <a class="btn" href="{{ config('app.url') ?: 'https://setuserve.com' }}">Open SetuServe</a>
        </div>
    </div>
@endsection
