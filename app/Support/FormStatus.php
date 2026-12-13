<?php

namespace App\Support;

use App\Models\ApplicationForm;

/**
 * Keeps a form's status and current version pointer in sync with its versions.
 *
 * A form that has a live published version stays published while a new draft
 * version is being prepared. Only when no published version exists is the form
 * a draft.
 *
 * The current version always points at the live published version, so the
 * partner facing catalogue keeps serving the approved content until an
 * administrator explicitly publishes the new draft.
 */
class FormStatus
{
    public static function sync(ApplicationForm $form): ApplicationForm
    {
        $published = self::publishedVersion($form);

        if ($published) {
            $form->status = 'published';
            $form->current_version = $published->version;
        } else {
            $form->status = 'draft';

            $draft = self::draftVersion($form);

            if ($draft) {
                $form->current_version = $draft->version;
            }
        }

        $form->save();

        return $form;
    }

    public static function publishedVersion(ApplicationForm $form)
    {
        return $form->versions()
            ->where('status', 'published')
            ->orderByDesc('version')
            ->first();
    }

    public static function draftVersion(ApplicationForm $form)
    {
        return $form->versions()
            ->where('status', 'draft')
            ->orderByDesc('version')
            ->first();
    }
}
