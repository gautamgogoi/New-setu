@extends('setup.layout')

@section('title', 'Step 4 of 6 - Create the super administrator')

@section('content')
    @include('setup._steps', ['current' => 'admin'])

    <div class="card">
        <h2>Create the super administrator</h2>
        <p class="sub">
            This is the only account created during the installation. It has unrestricted access to every
            module. There are no default credentials and no demo users.
        </p>

        <div class="alert ok">
            {{ $permissions['granted'] }} of {{ $permissions['registered'] }} registered permissions are ready.
        </div>

        <form method="POST" action="{{ route('setup.admin.create') }}">
            @csrf

            <div class="field">
                <label for="name">Full name</label>
                <input type="text" id="name" name="name" value="{{ old('name') }}" required autocomplete="name">
            </div>

            <div class="row">
                <div class="field">
                    <label for="email">Email address</label>
                    <input type="email" id="email" name="email" value="{{ old('email') }}" required autocomplete="username">
                </div>
                <div class="field">
                    <label for="mobile">Mobile number</label>
                    <input type="text" id="mobile" name="mobile" value="{{ old('mobile') }}" required autocomplete="tel">
                </div>
            </div>

            <div class="row">
                <div class="field">
                    <label for="password">Password</label>
                    <input type="password" id="password" name="password" required autocomplete="new-password">
                    <div class="hint">At least 12 characters, with upper case, lower case, a number and a symbol.</div>
                </div>
                <div class="field">
                    <label for="password_confirmation">Confirm password</label>
                    <input type="password" id="password_confirmation" name="password_confirmation" required autocomplete="new-password">
                </div>
            </div>

            <div class="actions">
                <button type="submit">Create the super administrator</button>
            </div>
        </form>
    </div>
@endsection
