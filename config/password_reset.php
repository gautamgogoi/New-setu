<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Frontend URL
    |--------------------------------------------------------------------------
    |
    | Public origin of the Next.js frontend. Password reset links are built
    | from this value so the link always lands on the branded reset screen
    | instead of a raw API response.
    |
    */

    'frontend_url' => rtrim((string) env('FRONTEND_URL', 'http://localhost:4000'), '/'),

    /*
    |--------------------------------------------------------------------------
    | Token Lifetime (minutes)
    |--------------------------------------------------------------------------
    */

    'expire_minutes' => (int) env('PASSWORD_RESET_EXPIRE_MINUTES', 60),

    /*
    |--------------------------------------------------------------------------
    | Expose The Link In The API Response
    |--------------------------------------------------------------------------
    |
    | Strictly a local development convenience: when the mailer is not
    | configured the reset link is returned in the API response so the flow can
    | still be exercised end to end. Never enable this in production.
    |
    */

    'expose_link' => (bool) env('PASSWORD_RESET_EXPOSE_LINK', false),

];
