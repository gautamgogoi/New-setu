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
  return response()->json(['data'=>['email'=>$m->email_address,'display_name'=>$r->user()->name,'connected'=>(bool)config('services.hostinger_mail.api_token'),'provider'=>'Hostinger Email']]);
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
  $m=$this->mapping($r);$d=$r->validate(['to'=>['required','array','min:1','max:10'],'to.*'=>['required','email','max:254'],'cc'=>['nullable','array','max:10'],'cc.*'=>['email','max:254'],'subject'=>['required','string','max:250'],'text'=>['required','string','max:30000']]);
  return $this->proxy(function()use($m,$d,$r){$p=['to'=>array_values(array_unique($d['to'])),'displayName'=>$r->user()->name,'subject'=>trim($d['subject']),'text'=>$d['text']];if(!empty($d['cc']))$p['cc']=array_values(array_unique($d['cc']));$this->mail->send($m->mailbox_resource_id,$p);$this->audit($r,'message.sent',$m->email_address,['to'=>$p['to'],'subject'=>$p['subject']]);return response()->json(['message'=>'Hostinger accepted the email for delivery.'],202);});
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
