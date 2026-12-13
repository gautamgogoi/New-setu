@extends('setup.layout')

@section('title', 'Step 6 of 6 - Finish the installation')

@section('content')
    @include('setup._steps', ['current' => 'complete'])

    <div class="card">
        <h2>Verify and finish</h2>
        <p class="sub">
            These checks run against the live configuration. When everything passes, finishing the
            installation clears the caches and permanently locks the <code>/setup</code> installer.
        </p>

        <table>
            <thead>
                <tr>
                    <th style="width:38%">Check</th>
                    <th style="width:16%">Status</th>
                    <th>Detail</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($checks as $check)
                    <tr>
                        <td>{{ $check['label'] }}</td>
                        <td>
                            <span class="pill {{ $check['state'] }}">
                                {{ $check['state'] === 'pass' ? 'PASS' : 'FAILED' }}
                            </span>
                        </td>
                        <td class="muted">{{ $check['detail'] }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>

        <div class="actions">
            <form method="POST" action="{{ route('setup.finish') }}">
                @csrf
                <button type="submit">Finish the installation</button>
            </form>
        </div>
    </div>
@endsection
