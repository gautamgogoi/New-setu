<?php
use App\Http\Controllers\Api\MailboxController;
use Illuminate\Support\Facades\Route;
return function () {
 Route::prefix('api/v1')->middleware(['api','auth:sanctum'])->group(function(){
  Route::get('/mailbox/bootstrap',[MailboxController::class,'bootstrap']);
  Route::get('/mailbox/folders',[MailboxController::class,'folders']);
  Route::get('/mailbox/messages',[MailboxController::class,'messages']);
  Route::get('/mailbox/messages/{folder}/{uid}',[MailboxController::class,'showMessage'])->where('uid','[0-9]+');
  Route::post('/mailbox/messages',[MailboxController::class,'send']);
  Route::post('/mailbox/messages/{folder}/{uid}/read',[MailboxController::class,'markRead'])->where('uid','[0-9]+');
  Route::get('/admin/mailboxes/eligible-users',[MailboxController::class,'eligibleUsers']);
  Route::get('/admin/mailboxes/mappings',[MailboxController::class,'adminMappings']);
  Route::post('/admin/mailboxes/mappings',[MailboxController::class,'saveMapping']);
  Route::get('/admin/mailboxes/audit',[MailboxController::class,'adminAudit']);
 });
};
