<?php

namespace App\Services;

use BaconQrCode\Common\ErrorCorrectionLevel;
use BaconQrCode\Renderer\Color\Rgb;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\EyeFill;
use BaconQrCode\Renderer\RendererStyle\Fill;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use RuntimeException;

/**
 * Generates QR codes locally (no external service, no network calls).
 */
class QrCodeService
{
    /**
     * Render a QR code as an SVG document.
     */
    public function svg(string $payload, int $size = 320, string $foreground = '#0B2A5B'): string
    {
        if (trim($payload) === '') {
            throw new RuntimeException('QR payload cannot be empty.');
        }

        [$r, $g, $b] = $this->hexToRgb($foreground);

        $renderer = new ImageRenderer(
            new RendererStyle(
                $size,
                1,
                null,
                null,
                Fill::withForegroundColor(
                    new Rgb(255, 255, 255),
                    new Rgb($r, $g, $b),
                    EyeFill::uniform(new Rgb($r, $g, $b)),
                    EyeFill::uniform(new Rgb($r, $g, $b)),
                    EyeFill::uniform(new Rgb($r, $g, $b)),
                ),
            ),
            new SvgImageBackEnd(),
        );

        $writer = new Writer($renderer);

        return $writer->writeString($payload, 'UTF-8', ErrorCorrectionLevel::M());
    }

    /**
     * @return array{0:int,1:int,2:int}
     */
    private function hexToRgb(string $hex): array
    {
        $hex = ltrim(trim($hex), '#');

        if (strlen($hex) === 3) {
            $hex = $hex[0].$hex[0].$hex[1].$hex[1].$hex[2].$hex[2];
        }

        if (! preg_match('/^[0-9a-fA-F]{6}$/', $hex)) {
            return [11, 42, 91];
        }

        return [
            (int) hexdec(substr($hex, 0, 2)),
            (int) hexdec(substr($hex, 2, 2)),
            (int) hexdec(substr($hex, 4, 2)),
        ];
    }
}
