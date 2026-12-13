@extends('setup.layout')

@section('title', 'Step 1 of 6 - Server requirements')

@section('content')
    @include('setup._steps', ['current' => 'requirements'])

    <div class="card">
        <h2>Server requirements</h2>
        <p class="sub">
            SetuServe needs the checks below to pass before it can install itself.
            Fix anything marked as failed, then reload this page.
        </p>

        <table>
            <thead>
                <tr>
                    <th style="width:38%">Check</th>
                    <th style="width:14%">Status</th>
                    <th>Detail</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($checks as $check)
                    <tr>
                        <td>{{ $check['label'] }}</td>
                        <td>
                            <span class="pill {{ $check['state'] }}">
                                {{ $check['state'] === 'pass' ? 'PASS' : ($check['state'] === 'warning' ? 'WARNING' : 'FAILED') }}
                            </span>
                        </td>
                        <td class="muted">{{ $check['detail'] }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>

        <div class="actions">
            @if ($blocked)
                <span class="alert error" style="margin:0;">Resolve the failed checks above before continuing.</span>
            @else
                <form method="POST" action="{{ route('setup.requirements') }}">
                    @csrf
                    <button type="submit">Continue to database setup</button>
                </form>
            @endif
        </div>
    </div>
@endsection
