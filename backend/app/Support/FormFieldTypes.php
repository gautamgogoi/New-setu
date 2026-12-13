<?php

namespace App\Support;

/**
 * The canonical form field type vocabulary.
 *
 * The dynamic form renderer in the frontend understands exactly these types.
 * Anything else falls back to a plain text input, so every type that reaches
 * the database is normalised through this class.
 */
class FormFieldTypes
{
    public const SHORT_TEXT = 'short_text';
    public const LONG_TEXT = 'long_text';
    public const NUMBER = 'number';
    public const MOBILE = 'mobile';
    public const EMAIL = 'email';
    public const DATE = 'date';
    public const DROPDOWN = 'dropdown';
    public const MULTI_SELECT = 'multi_select';
    public const RADIO = 'radio';
    public const CHECKBOX = 'checkbox';
    public const FILE_UPLOAD = 'file_upload';
    public const PAN = 'pan';
    public const ADDRESS = 'address';
    public const PINCODE = 'pincode';
    public const BANK_DETAILS = 'bank_details';
    public const DECLARATION = 'declaration';
    public const SIGNATURE = 'signature';

    /**
     * @return array<int, string>
     */
    public static function all(): array
    {
        return [
            self::SHORT_TEXT,
            self::LONG_TEXT,
            self::NUMBER,
            self::MOBILE,
            self::EMAIL,
            self::DATE,
            self::DROPDOWN,
            self::MULTI_SELECT,
            self::RADIO,
            self::CHECKBOX,
            self::FILE_UPLOAD,
            self::PAN,
            self::ADDRESS,
            self::PINCODE,
            self::BANK_DETAILS,
            self::DECLARATION,
            self::SIGNATURE,
        ];
    }

    /**
     * Types that always carry a list of options.
     */
    public static function hasOptions(string $type): bool
    {
        return in_array($type, [self::DROPDOWN, self::MULTI_SELECT, self::RADIO], true);
    }

    /**
     * Aliases that AI providers and legacy data commonly produce.
     *
     * @var array<string, string>
     */
    protected static function aliases(): array
    {
        return [
            'text' => self::SHORT_TEXT,
            'string' => self::SHORT_TEXT,
            'short' => self::SHORT_TEXT,
            'textarea' => self::LONG_TEXT,
            'long' => self::LONG_TEXT,
            'paragraph' => self::LONG_TEXT,
            'int' => self::NUMBER,
            'integer' => self::NUMBER,
            'float' => self::NUMBER,
            'decimal' => self::NUMBER,
            'currency' => self::NUMBER,
            'amount' => self::NUMBER,
            'phone' => self::MOBILE,
            'phone_number' => self::MOBILE,
            'tel' => self::MOBILE,
            'mobile_number' => self::MOBILE,
            'mail' => self::EMAIL,
            'datetime' => self::DATE,
            'dob' => self::DATE,
            'date_of_birth' => self::DATE,
            'select' => self::DROPDOWN,
            'selectbox' => self::DROPDOWN,
            'dropdown' => self::DROPDOWN,
            'choice' => self::DROPDOWN,
            'multi' => self::MULTI_SELECT,
            'multiselect' => self::MULTI_SELECT,
            'multi_select' => self::MULTI_SELECT,
            'checkbox_group' => self::MULTI_SELECT,
            'boolean' => self::CHECKBOX,
            'tick' => self::CHECKBOX,
            'file' => self::FILE_UPLOAD,
            'file_upload' => self::FILE_UPLOAD,
            'upload' => self::FILE_UPLOAD,
            'document' => self::FILE_UPLOAD,
            'document_upload' => self::FILE_UPLOAD,
            'pan_number' => self::PAN,
            'pan_card' => self::PAN,
            'long_address' => self::ADDRESS,
            'location' => self::ADDRESS,
            'pin' => self::PINCODE,
            'pin_code' => self::PINCODE,
            'zipcode' => self::PINCODE,
            'bank' => self::BANK_DETAILS,
            'bank_account' => self::BANK_DETAILS,
            'declaration' => self::DECLARATION,
            'consent' => self::DECLARATION,
            'agree' => self::DECLARATION,
            'sign' => self::SIGNATURE,
        ];
    }

    /**
     * Map any incoming type onto the canonical vocabulary.
     */
    public static function normalize(?string $type): string
    {
        $key = strtolower(trim((string) $type));
        $key = str_replace([' ', '-'], '_', $key);

        if ($key === '') {
            return self::SHORT_TEXT;
        }

        if (in_array($key, self::all(), true)) {
            return $key;
        }

        return self::aliases()[$key] ?? self::SHORT_TEXT;
    }
}
