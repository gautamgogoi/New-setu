<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>@yield('title', 'SetuServe installation')</title>
    <style>
        :root {
            --brand: #0f766e;
            --brand-dark: #115e59;
            --ink: #0f172a;
            --muted: #64748b;
            --line: #e2e8f0;
            --bg: #f8fafc;
            --pass: rgb(21, 128, 61);
            --pass-bg: rgb(220, 252, 231);
            --warn: #b45309;
            --warn-bg: #fef3c7;
            --fail: #b91c1c;
            --fail-bg: #fee2e2;
        }
        * { box-sizing: border-box; }
        body {
            margin: 0;
            font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            background: var(--bg);
            color: var(--ink);
            line-height: 1.55;
            font-size: 16px;
        }
        .shell { max-width: 880px; margin: 0 auto; padding: 24px 16px 64px; }
        header.brand { display: flex; align-items: center; gap: 12px; padding: 8px 0 24px; }
        header.brand .mark {
            width: 40px; height: 40px; border-radius: 10px;
            background: var(--brand); color: #fff; display: grid; place-items: center;
            font-weight: 700; font-size: 18px;
        }
        header.brand h1 { font-size: 18px; margin: 0; }
        header.brand p { margin: 0; font-size: 13px; color: var(--muted); }
        .card {
            background: #fff; border: 1px solid var(--line); border-radius: 14px;
            padding: 20px; margin-bottom: 18px;
        }
        h2 { font-size: 18px; margin: 0 0 6px; }
        .sub { color: var(--muted); font-size: 14px; margin: 0 0 16px; }
        ol.steps { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; padding: 0; margin: 0 0 20px; }
        ol.steps li {
            font-size: 12px; padding: 5px 10px; border-radius: 999px;
            background: #eef2f7; color: var(--muted); border: 1px solid var(--line);
        }
        ol.steps li.done { background: var(--pass-bg); color: var(--pass); border-color: #bbf7d0; }
        ol.steps li.current { background: var(--brand); color: #fff; border-color: var(--brand); }
        label { display: block; font-weight: 600; font-size: 14px; margin-bottom: 6px; }
        .field { margin-bottom: 16px; }
        input[type=text], input[type=password], input[type=email], input[type=number], input[type=url], select {
            width: 100%; padding: 11px 12px; border: 1px solid var(--line);
            border-radius: 9px; font-size: 15px; background: #fff; color: var(--ink);
        }
        input:focus, select:focus { outline: 2px solid var(--brand); outline-offset: 1px; border-color: var(--brand); }
        .hint { font-size: 12px; color: var(--muted); margin-top: 5px; }
        .row { display: grid; grid-template-columns: 2fr 1fr; gap: 12px; }
        button, .btn {
            display: inline-block; padding: 12px 18px; border-radius: 10px; border: 0;
            background: var(--brand); color: #fff; font-size: 15px; font-weight: 600;
            cursor: pointer; text-decoration: none;
        }
        button:hover, .btn:hover { background: var(--brand-dark); }
        button.secondary { background: #e2e8f0; color: var(--ink); }
        button.secondary:hover { background: #cbd5e1; }
        .actions { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 8px; }
        .alert { border-radius: 10px; padding: 12px 14px; margin-bottom: 16px; font-size: 14px; }
        .alert.error { background: var(--fail-bg); color: var(--fail); border: 1px solid #fecaca; }
        .alert.ok { background: var(--pass-bg); color: var(--pass); border: 1px solid #bbf7d0; }
        .alert.info { background: var(--warn-bg); color: var(--warn); border: 1px solid #fde68a; }
        table { width: 100%; border-collapse: collapse; font-size: 14px; }
        th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid var(--line); vertical-align: top; }
        th { font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); }
        .pill { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 12px; font-weight: 700; }
        .pill.pass { background: var(--pass-bg); color: var(--pass); }
        .pill.warning { background: var(--warn-bg); color: var(--warn); }
        .pill.failed { background: var(--fail-bg); color: var(--fail); }
        .muted { color: var(--muted); font-size: 13px; }
        code { background: #f1f5f9; padding: 2px 6px; border-radius: 5px; font-size: 13px; word-break: break-all; }
        .actions a.btn { flex: 0 0 auto; }
        @media (max-width: 560px) {
            .row { grid-template-columns: 1fr; }
            .actions button, .actions .btn { width: 100%; text-align: center; }
        }
    </style>
</head>
<body>
<div class="shell">
    <header class="brand">
        <div class="mark">S</div>
        <div>
            <h1>SetuServe</h1>
            <p>Production installation assistant</p>
        </div>
    </header>

    @if (session('error'))
        <div class="alert error">{{ session('error') }}</div>
    @endif

    @if (isset($errors) && $errors->any())
        <div class="alert error">
            <ul style="margin:0; padding-left:18px;">
                @foreach ($errors->all() as $error)
                    <li>{{ $error }}</li>
                @endforeach
            </ul>
        </div>
    @endif

    @yield('content')
</div>
</body>
</html>
