<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\DocumentVaultItem;
use App\Models\RelationshipManager;
use App\Services\DocumentsVaultService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;
class DocumentsVaultController extends Controller {
 public function __construct(private readonly DocumentsVaultService $vault){}
 public function index(Request $r): JsonResponse {
  $this->assertAccess($r);$q=Application::with(['customer:id,name,mobile','service:id,name','assignedRm.user:id,name'])->withCount('vaultDocuments')->orderByDesc('updated_at');$this->scope($q,$r);
  if($s=trim((string)$r->query('search','')))$q->where(fn($x)=>$x->where('application_code','like','%'.$s.'%')->orWhereHas('customer',fn($c)=>$c->where('name','like','%'.$s.'%')));
  $p=$q->paginate(min(max($r->integer('per_page',20),1),100));
  return response()->json(['data'=>$p->getCollection()->map(fn(Application $a)=>['id'=>$a->id,'application_code'=>$a->application_code,'customer_name'=>$a->customer?->name??'Customer','customer_mobile'=>$a->customer?->mobile,'service_name'=>$a->service?->name,'status'=>$a->status,'assigned_rm'=>$a->assignedRm?->user?->name,'folder_name'=>$this->vault->folderName($a),'document_count'=>$a->vault_documents_count,'updated_at'=>$a->updated_at?->toIso8601String()])->all(),'meta'=>['current_page'=>$p->currentPage(),'last_page'=>$p->lastPage(),'total'=>$p->total()]]);
 }
 public function show(Request $r,int $applicationId): JsonResponse {
  $this->assertAccess($r);$a=Application::with(['customer','service','vaultDocuments.uploader'])->findOrFail($applicationId);$this->assertApplicationAccess($r,$a);
  return response()->json(['data'=>['application'=>['id'=>$a->id,'application_code'=>$a->application_code,'customer_name'=>$a->customer?->name,'service_name'=>$a->service?->name,'status'=>$a->status,'folder_name'=>$this->vault->folderName($a)],'documents'=>$a->vaultDocuments->sortByDesc('created_at')->values()->map(fn(DocumentVaultItem $d)=>['id'=>$d->id,'document_name'=>$d->document_name,'file_name'=>$d->file_name,'source_type'=>$d->source_type,'status'=>$d->status,'mime_type'=>$d->mime_type,'size_bytes'=>$d->size_bytes,'uploaded_by'=>$d->uploader?->name,'created_at'=>$d->created_at?->toIso8601String()])]]);
 }
 public function generateForm(Request $r,int $applicationId): JsonResponse {$this->assertAccess($r);$a=Application::findOrFail($applicationId);$this->assertApplicationAccess($r,$a);$this->vault->syncApplication($a);return response()->json(['message'=>'Application form PDF generated and saved in the vault.']);}
 public function requestDocument(Request $r,int $applicationId): JsonResponse {
  $this->assertAccess($r);$a=Application::findOrFail($applicationId);$this->assertApplicationAccess($r,$a);$d=$r->validate(['document_name'=>['required','string','max:180'],'note'=>['nullable','string','max:1000']]);
  $item=DocumentVaultItem::create(['application_id'=>$a->id,'customer_id'=>$a->customer_id,'folder_name'=>$this->vault->folderName($a),'source_type'=>'requested','document_name'=>$d['document_name'],'status'=>'requested','uploaded_by'=>$r->user()->id,'metadata'=>['note'=>$d['note']??null]]);
  return response()->json(['message'=>'Document request added to the case vault.','data'=>['id'=>$item->id]],201);
 }
 public function upload(Request $r,int $applicationId): JsonResponse {
  $this->assertAccess($r);$a=Application::findOrFail($applicationId);$this->assertApplicationAccess($r,$a);$d=$r->validate(['document_name'=>['required','string','max:180'],'file'=>['required','file','max:20480','mimes:pdf,jpg,jpeg,png,webp'],'request_id'=>['nullable','integer','exists:document_vault_items,id']]);
  $item=$this->vault->storeRequestedUpload($a,$d['document_name'],$d['file'],$r->user()->id,$d['request_id']??null);return response()->json(['message'=>'Document uploaded to the case vault.','data'=>['id'=>$item->id]],201);
 }
 public function download(Request $r,int $applicationId,int $itemId): StreamedResponse|JsonResponse {
  $this->assertAccess($r);$a=Application::findOrFail($applicationId);$this->assertApplicationAccess($r,$a);$item=DocumentVaultItem::where('application_id',$applicationId)->findOrFail($itemId);
  if(!$item->file_path||!Storage::disk('private')->exists($item->file_path))return response()->json(['message'=>'This file is not available in the vault.'],404);
  return Storage::disk('private')->download($item->file_path,$item->file_name?:'document');
 }
 private function assertAccess(Request $r): void {$u=$r->user();abort_unless($u&&$u->hasPermission('applications.view'),403,'You do not have permission to access the documents vault.');abort_unless($u->hasRole('super_admin','admin_staff','finance_manager','relationship_manager'),403,'Documents vault is available to Admin and Relationship Managers only.');}
 private function scope($q,Request $r): void {$u=$r->user();if($u->role?->slug==='relationship_manager'){$rm=RelationshipManager::where('user_id',$u->id)->first();$q->where('assigned_rm_id',$rm?->id??0);}elseif(!$u->hasRole('super_admin','admin_staff','finance_manager'))$q->whereRaw('1 = 0');}
 private function assertApplicationAccess(Request $r,Application $a): void {$u=$r->user();if($u->hasRole('super_admin','admin_staff','finance_manager'))return;$rm=RelationshipManager::where('user_id',$u->id)->first();abort_unless($rm&&(int)$a->assigned_rm_id===(int)$rm->id,403,'This application is not assigned to you.');}
}
