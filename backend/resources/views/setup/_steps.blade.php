@php
    $setupSteps = [
        ['key' => 'requirements', 'label' => 'Requirements'],
        ['key' => 'database', 'label' => 'Database'],
        ['key' => 'installed', 'label' => 'Install schema'],
        ['key' => 'admin', 'label' => 'Super admin'],
        ['key' => 'configuration', 'label' => 'Configuration'],
        ['key' => 'complete', 'label' => 'Finish'],
    ];
    $setupCurrentIndex = null;

    foreach ($setupSteps as $setupIndex => $setupStep) {
        if ($setupStep['key'] === $current) {
            $setupCurrentIndex = $setupIndex;
            break;
        }
    }
@endphp

<ol class="steps">
    @foreach ($setupSteps as $setupIndex => $setupStep)
        <li class="{{ $setupIndex === $setupCurrentIndex ? 'current' : (($progress[$setupStep['key']] ?? false) ? 'done' : '') }}">
            {{ $setupStep['label'] }}
        </li>
    @endforeach
</ol>
