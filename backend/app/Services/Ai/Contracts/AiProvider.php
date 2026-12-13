<?php

namespace App\Services\Ai\Contracts;

interface AiProvider
{
    /**
     * A short identifier for the provider, e.g. "openrouter" or "local".
     */
    public function name(): string;

    /**
     * True when the provider has everything it needs to answer a request.
     */
    public function isConfigured(): bool;

    /**
     * Produce a structured form proposal from a natural language prompt.
     *
     * @param  array<string, mixed>  $context
     * @return array{title:string,description:string,instructions:string,sections:array<int,array<string,mixed>>}
     */
    public function proposeForm(string $prompt, array $context = []): array;
}
