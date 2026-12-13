<?php

use App\Http\Controllers\Setup\SetupController;
use App\Http\Middleware\EnsureSetupIsAvailable;
use App\Http\Middleware\PrepareSetupRequest;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Production installer routes
|--------------------------------------------------------------------------
|
| The installer runs once, before the application has been configured. It is
| disabled permanently once storage/app/setup/installed.lock exists.
|
*/

Route::middleware([PrepareSetupRequest::class, EnsureSetupIsAvailable::class, 'web'])
    ->group(function () {
        Route::get('/', [SetupController::class, 'index'])->name('setup.index');
        Route::post('/requirements/continue', [SetupController::class, 'continueToDatabase'])->name('setup.requirements');

        Route::get('/database', [SetupController::class, 'database'])->name('setup.database');
        Route::post('/database/test', [SetupController::class, 'testDatabase'])->name('setup.database.test');
        Route::post('/database', [SetupController::class, 'saveDatabase'])->name('setup.database.save');

        Route::get('/install', [SetupController::class, 'install'])->name('setup.install');
        Route::post('/install', [SetupController::class, 'runInstall'])->name('setup.install.run');

        Route::get('/admin', [SetupController::class, 'admin'])->name('setup.admin');
        Route::post('/admin', [SetupController::class, 'createAdmin'])->name('setup.admin.create');

        Route::get('/configuration', [SetupController::class, 'configuration'])->name('setup.configuration');
        Route::post('/configuration', [SetupController::class, 'saveConfiguration'])->name('setup.configuration.save');

        Route::get('/complete', [SetupController::class, 'complete'])->name('setup.complete');
        Route::post('/complete', [SetupController::class, 'finish'])->name('setup.finish');
    });

Route::middleware([PrepareSetupRequest::class, 'web'])
    ->get('/done', [SetupController::class, 'done'])->name('setup.done');
