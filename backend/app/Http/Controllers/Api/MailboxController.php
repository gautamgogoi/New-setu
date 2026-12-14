<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\HostingerMailService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Throwable;
class MailboxController extends Controller {
 public function __construct(private readonly HostingerMailService $mail) {}
 public function bootstrap(Request $r): JsonResponse {
  $m=$this->mapping($r);
  return response()->json(['data'=>['email'=>$m->email_address,'display_name'=>$r->user()->name,'connected'=>(bool)(DB::table('mail_provider_settings')->where('provider','hostinger')->value('encrypted_token') ?: config('services.hostinger_mail.api_token')),'provider'=>'Hostinger Email']]);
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
  $m=$this->mapping($r);$d=$r->validate(['to'=>['required','array','min:1','max:10'],'to.*'=>['required','email','max:254'],'cc'=>['nullable','array','max:10'],'cc.*'=>['email','max:254'],'bcc'=>['nullable','array','max:10'],'bcc.*'=>['email','max:254'],'subject'=>['required','string','max:250'],'text'=>['nullable','string','max:30000'],'html'=>['nullable','string','max:1000000'],'attachments'=>['nullable','array','max:10'],'attachments.*.filename'=>['required_with:attachments','string','max:255'],'attachments.*.content'=>['required_with:attachments','string','max:40000000'],'attachments.*.contentType'=>['nullable','string','max:150'],'attachments.*.encoding'=>['nullable','in:base64'],'inReplyTo'=>['nullable','array:uid,folder'],'inReplyTo.uid'=>['required_with:inReplyTo','integer','min:1'],'inReplyTo.folder'=>['required_with:inReplyTo','string','max:120'],'forwardOf'=>['nullable','array:uid,folder'],'forwardOf.uid'=>['required_with:forwardOf','integer','min:1'],'forwardOf.folder'=>['required_with:forwardOf','string','max:120']]);
  return $this->proxy(function()use($m,$d,$r){$p=['to'=>array_values(array_unique($d['to'])),'displayName'=>$r->user()->name,'subject'=>trim($d['subject'])];foreach(['text','html','cc','bcc','attachments','inReplyTo','forwardOf'] as $key)if(array_key_exists($key,$d) && $d[$key]!==null)$p[$key]=$d[$key];if(!empty($p['cc']))$p['cc']=array_values(array_unique($p['cc']));if(!empty($p['bcc']))$p['bcc']=array_values(array_unique($p['bcc']));$this->mail->send($m->mailbox_resource_id,$p);$this->audit($r,'message.sent',$m->email_address,['to'=>$p['to'],'subject'=>$p['subject']]);return response()->json(['message'=>'Hostinger accepted the email for delivery.'],202);});
 }
 public function markRead(Request $r,string $folder,int $uid): JsonResponse {
  $m=$this->mapping($r);return $this->proxy(function()use($m,$folder,$uid,$r){$out=$this->mail->markRead($m->mailbox_resource_id,$folder,$uid);$this->audit($r,'message.mark_read',$m->email_address,['folder'=>$folder,'uid'=>$uid]);return response()->json(['data'=>$out]);});
 }
 public function searchMessages(Request $r): JsonResponse {
  $m=$this->mapping($r);$d=$r->validate(['folder'=>['nullable','string','max:120'],'page'=>['nullable','integer','min:1'],'per_page'=>['nullable','integer','min:1','max:100'],'text'=>['nullable','string','max:1024'],'subject'=>['nullable','string','max:1024'],'from'=>['nullable','string','max:320'],'to'=>['nullable','string','max:320'],'since'=>['nullable','date_format:Y-m-d'],'before'=>['nullable','date_format:Y-m-d'],'flags'=>['nullable','array','max:10'],'flags.*'=>['string','max:255']]);
  return $this->proxy(function()use($m,$d,$r){$folder=$d['folder']??'INBOX';$criteria=array_intersect_key($d,array_flip(['text','subject','from','to','since','before','flags']));$out=$this->mail->searchMessages($m->mailbox_resource_id,$folder,$criteria,(int)($d['page']??1),(int)($d['per_page']??25));$this->audit($r,'messages.search',$m->email_address,['folder'=>$folder]);return response()->json($out);});
 }
 public function moveMessage(Request $r,string $folder,int $uid): JsonResponse {
  $m=$this->mapping($r);$d=$r->validate(['target_folder'=>['required','string','max:100']]);
  return $this->proxy(function()use($m,$d,$folder,$uid,$r){$this->mail->moveMessage($m->mailbox_resource_id,$folder,$uid,$d['target_folder']);$this->audit($r,'message.moved',$m->email_address,['folder'=>$folder,'uid'=>$uid,'target'=>$d['target_folder']]);return response()->json(['message'=>'Message moved.']);});
 }
 public function updateFlags(Request $r,string $folder,int $uid): JsonResponse {
  $m=$this->mapping($r);$d=$r->validate(['add_flags'=>['nullable','array','max:10'],'add_flags.*'=>['string','max:255'],'remove_flags'=>['nullable','array','max:10'],'remove_flags.*'=>['string','max:255']]);
  if(empty($d['add_flags']) && empty($d['remove_flags']))throw ValidationException::withMessages(['add_flags'=>'Select at least one flag change.']);
  return $this->proxy(function()use($m,$d,$folder,$uid,$r){$out=$this->mail->updateFlags($m->mailbox_resource_id,$folder,$uid,$d['add_flags']??[],$d['remove_flags']??[]);$this->audit($r,'message.flags_updated',$m->email_address,['folder'=>$folder,'uid'=>$uid]);return response()->json(['data'=>$out]);});
 }
 public function createDraft(Request $r): JsonResponse {
  $m=$this->mapping($r);$d=$r->validate(['to'=>['nullable','array','max:10'],'to.*'=>['email','max:254'],'cc'=>['nullable','array','max:10'],'cc.*'=>['email','max:254'],'bcc'=>['nullable','array','max:10'],'bcc.*'=>['email','max:254'],'subject'=>['nullable','string','max:998'],'text'=>['nullable','string','max:1000000'],'html'=>['nullable','string','max:1000000'],'attachments'=>['nullable','array','max:10'],'attachments.*.filename'=>['required_with:attachments','string','max:255'],'attachments.*.content'=>['required_with:attachments','string','max:40000000']]);
  return $this->proxy(function()use($m,$d,$r){$p=array_filter($d,fn($v)=>$v!==null);$p['displayName']=$r->user()->name;$out=$this->mail->createDraft($m->mailbox_resource_id,$p);$this->audit($r,'draft.created',$m->email_address,[]);return response()->json(['data'=>$out],201);});
 }
 public function quota(Request $r): JsonResponse {
  $m=$this->mapping($r);return $this->proxy(fn()=>response()->json(['data'=>$this->mail->quota($m->mailbox_resource_id)]));
 }
 public function createFolder(Request $r): JsonResponse {
  $m=$this->mapping($r);$d=$r->validate(['name'=>['required','string','min:1','max:100']]);
  return $this->proxy(function()use($m,$d,$r){$out=$this->mail->createFolder($m->mailbox_resource_id,trim($d['name']));$this->audit($r,'folder.created',$m->email_address,['name'=>$d['name']]);return response()->json(['data'=>$out],201);});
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
 private function superAdmin(Request $r): void {
  $u=$r->user();
  abort_unless($u && strtolower((string)$u->email)==='gautam@setuserve.com' && $u->hasRole('super_admin'),403,'Only the designated Super Admin can manage mail provider credentials.');
 }
 private function mapping(Request $r): object {
  $m=DB::table('user_mailboxes')->where('user_id',$r->user()->id)->where('is_active',true)->first();
  abort_unless($m && strcasecmp($m->email_address,(string)$r->user()->email)===0,404,'Your official mailbox is not linked. Contact an administrator.');return $m;
 }
 private function admin(Request $r): void {$u=$r->user();abort_unless($u && ($u->hasRole('super_admin','admin_staff','admin') || $u->hasPermission('mailboxes.manage')),403,'Administrator access required.');}
 private function audit(Request $r,string $event,string $email,array $meta=[]): void {
  DB::table('mailbox_audit_logs')->insert(['user_id'=>$r->user()->id,'mailbox_email'=>$email,'event'=>$event,'metadata'=>json_encode($meta,JSON_UNESCAPED_UNICODE),'ip_address'=>$r->ip(),'created_at'=>now()]);
 }
 private function proxy(callable $fn): JsonResponse {
  try{return $fn();}catch(Throwable $e){report($e);return response()->json(['message'=>str_contains($e->getMessage(),'HOSTINGER_MAIL_API_TOKEN')?'Hostinger Mail API token is not configured on the server.':'Hostinger Email is temporarily unavailable. Please try again.'],502);}
 }
}
