<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Application;
use App\Models\ApplicationCommunication;
use App\Services\HostingerMailService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Throwable;
class MailboxController extends Controller {
 public function __construct(private readonly HostingerMailService $mail) {}
 public function bootstrap(Request $r): JsonResponse {
  $m=$this->mapping($r);
  return response()->json(['data'=>['email'=>$m->email_address,'display_name'=>User::find($m->user_id)?->name ?? $r->user()->name,'connected'=>(bool)(DB::table('mail_provider_settings')->where('provider','hostinger')->value('encrypted_token') ?: config('services.hostinger_mail.api_token')),'provider'=>'Hostinger Email']]);
 }
 public function folders(Request $r): JsonResponse { $m=$this->mapping($r); return $this->proxy(fn()=>response()->json(['data'=>$this->mail->folders($m->mailbox_resource_id)])); }
 public function messages(Request $r): JsonResponse {
  $m=$this->mapping($r); $d=$r->validate(['folder'=>['nullable','string','max:120'],'page'=>['nullable','integer','min:1'],'per_page'=>['nullable','integer','min:1','max:50']]);
  return $this->proxy(function()use($m,$d,$r){$folder=$d['folder']??'INBOX';$out=$this->mail->messages($m->mailbox_resource_id,$folder,(int)($d['page']??1),(int)($d['per_page']??25));$this->audit($r,'messages.list',$m->email_address,['folder'=>$folder]);return response()->json($out);});
 }
 public function showMessage(Request $r,string $folder,int $uid): JsonResponse {
  $m=$this->mapping($r);return $this->proxy(function()use($m,$folder,$uid,$r){$out=$this->mail->message($m->mailbox_resource_id,$folder,$uid);$this->audit($r,'message.read',$m->email_address,['folder'=>$folder,'uid'=>$uid]);return response()->json(['data'=>$out]);});
 }
 public function send(Request $r): JsonResponse {
  $m=$this->mapping($r);
  $d=$r->validate([
   'to'=>['nullable','array','min:1','max:10','required_without:application_id'],'to.*'=>['required','email','max:254'],
   'cc'=>['nullable','array','max:10'],'cc.*'=>['email','max:254'],
   'bcc'=>['nullable','array','max:10'],'bcc.*'=>['email','max:254'],
   'subject'=>['required','string','max:250'],'text'=>['nullable','string','max:30000'],'html'=>['nullable','string','max:50000'],
   'attachments'=>['nullable','array','max:10'],'attachments.*.filename'=>['required_with:attachments','string','max:255'],
   'attachments.*.content'=>['required_with:attachments','string','max:15000000'],
   'attachments.*.contentType'=>['nullable','string','max:150'],
   'attachments.*.cid'=>['nullable','string','max:255'],'attachments.*.encoding'=>['nullable','in:base64,utf8'],
   'inReplyTo.uid'=>['nullable','integer','min:1'],'inReplyTo.folder'=>['nullable','string','max:120'],
   'application_id'=>['nullable','integer','exists:applications,id'],'communication_type'=>['nullable','in:general,status_update,document_request'],'requested_documents'=>['nullable','array','max:20'],'requested_documents.*'=>['string','max:180'],
   'forwardOf.uid'=>['nullable','integer','min:1'],'forwardOf.folder'=>['nullable','string','max:120'],
  ]);
  if(empty($d['text']) && empty($d['html'])) throw ValidationException::withMessages(['text'=>'A plain-text or HTML message body is required.']);
  if (($d['communication_type'] ?? 'general') === 'document_request' && empty($d['application_id'])) throw ValidationException::withMessages(['application_id'=>'Select a CRM application to track requested documents.']);
  $application = null;
  if (!empty($d['application_id'])) {
   $application = Application::with(['customer','partner','assignedRm.user','fieldAgent.user'])->findOrFail($d['application_id']);
   $this->authorizeApplicationCommunication($r, $application);

   // Route application email from the applicant's recorded communication consent.
   if (!$application->communication_confirmed_at || !in_array($application->communication_target, ['customer','partner'], true)) {
    throw ValidationException::withMessages(['application_id'=>'This application has no recorded customer/DSA communication preference. Obtain and record consent before sending lead email.']);
   }
   $primaryEmail = $application->communication_target === 'partner'
    ? $application->partner?->email
    : $application->customer?->email;
   if (!$primaryEmail || !filter_var($primaryEmail, FILTER_VALIDATE_EMAIL)) {
    throw ValidationException::withMessages(['application_id'=>'The consent-selected contact does not have a valid saved email address. Update the application contact details before sending.']);
   }
   $participantEmails = array_values(array_unique(array_filter([
    $application->customer?->email,
    $application->partner?->email,
    $application->assignedRm?->user?->email,
    $application->fieldAgent?->user?->email,
   ], fn ($email) => is_string($email) && filter_var($email, FILTER_VALIDATE_EMAIL))));
   $d['to'] = [$primaryEmail];
   $d['cc'] = array_values(array_filter($participantEmails, fn ($email) => strcasecmp($email, $primaryEmail) !== 0));
   $d['bcc'] = [];
   if (($d['communication_type'] ?? 'general') === 'document_request') {
    $requested = $d['requested_documents'] ?? [];
    if (!$requested) throw ValidationException::withMessages(['requested_documents'=>'Add at least one document to request.']);
    $d['text'] .= "\n\nDocuments requested:\n- ".implode("\n- ", $requested);
   }
  }
  if(!empty($d['inReplyTo']) && !empty($d['forwardOf'])) throw ValidationException::withMessages(['inReplyTo'=>'A message cannot be both a reply and a forward.']);
  return $this->proxy(function()use($m,$d,$r,$application){
   $p=['to'=>array_values(array_unique($d['to'] ?? [])),'displayName'=>$r->user()->name,'subject'=>trim($d['subject'])];
   foreach(['cc','bcc','text','html','attachments','inReplyTo','forwardOf'] as $key) if(!empty($d[$key])) $p[$key]=$d[$key];
   if (empty($p['to'])) throw ValidationException::withMessages(['to'=>'Add at least one recipient.']);
   $communication = null;
   if ($application) {
    $recipientsLower = array_map('strtolower', $p['to']);
    $recipientType = $application->customer && in_array(strtolower((string)$application->customer->email), $recipientsLower, true) ? 'customer' : ($application->partner && in_array(strtolower((string)$application->partner->email), $recipientsLower, true) ? 'partner' : ($application->assignedRm?->user && in_array(strtolower((string)$application->assignedRm->user->email), $recipientsLower, true) ? 'rm' : 'field_agent'));
    $communication = ApplicationCommunication::create([
     'application_id'=>$application->id,
     'channel'=>'email',
     'recipient_type'=>$recipientType,
     'recipient_name'=>match($recipientType) { 'customer' => $application->customer?->name, 'partner' => $application->partner?->business_name, 'rm' => $application->assignedRm?->user?->name, default => $application->fieldAgent?->user?->name },
     'destination'=>implode(', ',$p['to']),
     'subject'=>$p['subject'],
     'body'=>$p['text']??strip_tags($p['html']??''),
     'status'=>'queued',
     'provider'=>'Hostinger Mail API',
     'sent_by'=>$r->user()->id,
    ]);
   }
   try {
    $this->mail->send($m->mailbox_resource_id,$p);
    if ($communication) $communication->forceFill(['status'=>'sent','sent_at'=>now(),'error'=>null])->save();
    if ($application && ($d['communication_type'] ?? 'general') === 'document_request' && Schema::hasTable('application_document_requests')) {
     foreach (($d['requested_documents'] ?? []) as $documentName) {
      DB::table('application_document_requests')->insert([
       'application_id'=>$application->id,
       'requested_by'=>$r->user()->id,
       'requested_from'=>$recipientType,
       'document_name'=>trim($documentName),
       'instructions'=>$p['text'] ?? null,
       'status'=>'requested',
       'requested_at'=>now(),
       'created_at'=>now(),
       'updated_at'=>now(),
      ]);
     }
    }
   } catch (Throwable $e) {
    if ($communication) $communication->forceFill(['status'=>'failed','error'=>$e->getMessage()])->save();
    throw $e;
   }
   $this->audit($r,'message.sent',$m->email_address,['to'=>$p['to'],'subject'=>$p['subject'],'attachment_count'=>count($p['attachments']??[]),'application_id'=>$application?->id,'communication_type'=>$d['communication_type']??null]);
   return response()->json(['message'=>'Hostinger accepted the email for delivery.','application_id'=>$application?->id],202);
  });
 }
 public function markRead(Request $r,string $folder,int $uid): JsonResponse {
  $m=$this->mapping($r);return $this->proxy(function()use($m,$folder,$uid,$r){$out=$this->mail->markRead($m->mailbox_resource_id,$folder,$uid);$this->audit($r,'message.mark_read',$m->email_address,['folder'=>$folder,'uid'=>$uid]);return response()->json(['data'=>$out]);});
 }
 public function eligibleUsers(Request $r): JsonResponse {
  $this->admin($r);$users=User::where('email','like','%@setuserve.com')->whereIn('status',['active','approved'])->orderBy('name')->get(['id','name','email']);return response()->json(['data'=>$users]);
 }
 public function adminMappings(Request $r): JsonResponse {
  $this->admin($r);$rows=DB::table('user_mailboxes as m')->join('users as u','u.id','=','m.user_id')->select('m.id','m.user_id','m.email_address','m.mailbox_resource_id','m.is_active','u.name','u.status')->orderBy('u.name')->get();return response()->json(['data'=>$rows]);
 }
 public function saveMapping(Request $r): JsonResponse {
  $this->admin($r);$d=$r->validate(['user_id'=>['required','integer','exists:users,id'],'mailbox_resource_id'=>['required','string','max:120'],'is_active'=>['nullable','boolean']]);$u=User::findOrFail($d['user_id']);$email=strtolower(trim((string)$u->email));
  if(!str_ends_with($email,'@setuserve.com'))throw ValidationException::withMessages(['user_id'=>'Only official @setuserve.com accounts can be linked.']);
  DB::table('user_mailboxes')->updateOrInsert(['user_id'=>$u->id],['email_address'=>$email,'mailbox_resource_id'=>trim($d['mailbox_resource_id']),'is_active'=>$d['is_active']??true,'updated_at'=>now(),'created_at'=>now()]);
  $this->audit($r,'mailbox.linked',$email,['user_id'=>$u->id]);return response()->json(['message'=>'Mailbox linked successfully.']);
 }
 public function adminAudit(Request $r): JsonResponse {
  $this->admin($r);$p=DB::table('mailbox_audit_logs')->orderByDesc('id')->paginate(min($r->integer('per_page',30),100));return response()->json(['data'=>$p->items(),'meta'=>['current_page'=>$p->currentPage(),'last_page'=>$p->lastPage(),'total'=>$p->total()]]);
 }
 public function mailSettings(Request $r): JsonResponse {
  $this->superAdmin($r);
  $row=DB::table('mail_provider_settings')->where('provider','hostinger')->first();
  return response()->json(['data'=>['provider'=>'Hostinger Mail API','configured'=>(bool)($row && $row->encrypted_token),'base_url'=>$row->base_url??'https://api.mail.hostinger.com','token_hint'=>$row && $row->token_hint ? $row->token_hint : null,'updated_at'=>$row->updated_at??null]]);
 }
 public function updateMailSettings(Request $r): JsonResponse {
  $this->superAdmin($r);
  $d=$r->validate(['api_token'=>['required','string','min:20','max:5000'],'base_url'=>['nullable','url','starts_with:https://','max:255']]);
  $token=trim($d['api_token']);
  if(preg_match('/\s/',$token)) throw ValidationException::withMessages(['api_token'=>'The API token must not contain whitespace.']);
  $base=rtrim($d['base_url']??'https://api.mail.hostinger.com','/');
  DB::table('mail_provider_settings')->updateOrInsert(['provider'=>'hostinger'],['encrypted_token'=>\Illuminate\Support\Facades\Crypt::encryptString($token),'token_hint'=>substr($token,0,4).'••••'.substr($token,-4),'base_url'=>$base,'updated_by'=>$r->user()->id,'created_at'=>now(),'updated_at'=>now()]);
  $this->audit($r,'mail_provider.credentials_updated','system@setuserve.com',['provider'=>'hostinger']);
  return response()->json(['message'=>'Hostinger Mail API credentials saved securely. The token is encrypted and cannot be retrieved from this screen.']);
 }

 private function authorizeApplicationCommunication(Request $r, Application $application): void {
  $u=$r->user(); $role=$u->role?->slug;
  abort_unless($u->hasPermission('applications.communicate') || in_array($role,['super_admin','admin_staff','relationship_manager','finance_manager','retail_partner','field_agent','master_distributor','distributor'],true),403,'Application communication permission required.');

  if (in_array($role,['super_admin','admin_staff','finance_manager'],true)) return;

  if ($role==='relationship_manager') {
   $rm=\App\Models\RelationshipManager::where('user_id',$u->id)->first();
   abort_unless($rm && (int)$application->assigned_rm_id===(int)$rm->id,403,'This application is outside your assigned portfolio.');
   return;
  }
  if ($role==='retail_partner') {
   $partner=\App\Models\Partner::where('user_id',$u->id)->first();
   abort_unless($partner && (int)$application->partner_id===(int)$partner->id,403,'This application does not belong to your partner account.');
   return;
  }
  if ($role==='field_agent') {
   $agent=\App\Models\FieldAgent::where('user_id',$u->id)->first();
   abort_unless($agent && (int)$application->field_agent_id===(int)$agent->id,403,'This application is outside your assigned portfolio.');
   return;
  }
  if ($role==='distributor') {
   $distributor=\App\Models\Distributor::where('user_id',$u->id)->first();
   $partner=$application->partner_id ? \App\Models\Partner::find($application->partner_id) : null;
   abort_unless($distributor && $partner && (int)$partner->distributor_id===(int)$distributor->id,403,'This application is outside your distributor network.');
   return;
  }
  if ($role==='master_distributor') {
   $master=\App\Models\MasterDistributor::where('user_id',$u->id)->first();
   $partner=$application->partner_id ? \App\Models\Partner::find($application->partner_id) : null;
   $networkIds=$master ? \App\Models\Distributor::where('master_distributor_id',$master->id)->pluck('id') : collect();
   $allowed=$master && $partner && ((int)$partner->master_distributor_id===(int)$master->id || ($partner->distributor_id && $networkIds->contains((int)$partner->distributor_id)));
   abort_unless($allowed,403,'This application is outside your master distributor network.');
   return;
  }

  abort(403,'You are not authorised to communicate about this application.');
 }
 private function superAdmin(Request $r): void {
  $u=$r->user();
  abort_unless($u && strtolower(trim((string)$u->email))==='gogoigautam33@gmail.com' && $u->hasRole('super_admin'),403,'Only the designated Super Admin can manage mail provider credentials.');
 }
 private function mapping(Request $r): object {
  $actor=$r->user();
  $targetUserId=(int)$actor->id;
  if($r->filled('mailbox_user_id') && (int)$r->input('mailbox_user_id') !== (int)$actor->id) {
   $this->superAdmin($r);
   $targetUserId=(int)$r->input('mailbox_user_id');
  }
  $target=User::findOrFail($targetUserId);
  $m=DB::table('user_mailboxes')->where('user_id',$targetUserId)->where('is_active',true)->first();
  abort_unless($m && strcasecmp($m->email_address,(string)$target->email)===0,404,'The selected official mailbox is not linked or is suspended.');
  return $m;
 }
 private function admin(Request $r): void {$u=$r->user();abort_unless($u && ($u->hasRole('super_admin') || $u->hasPermission('mailboxes.manage')),403,'Mailbox management permission required.');}
 private function audit(Request $r,string $event,string $email,array $meta=[]): void {
  DB::table('mailbox_audit_logs')->insert(['user_id'=>$r->user()->id,'mailbox_email'=>$email,'event'=>$event,'metadata'=>json_encode($meta,JSON_UNESCAPED_UNICODE),'ip_address'=>$r->ip(),'created_at'=>now()]);
 }
 private function proxy(callable $fn): JsonResponse {
  try{return $fn();}catch(Throwable $e){report($e);return response()->json(['message'=>str_contains($e->getMessage(),'HOSTINGER_MAIL_API_TOKEN')?'Hostinger Mail API token is not configured on the server.':'Hostinger Email is temporarily unavailable. Please try again.'],502);}
 }
}
