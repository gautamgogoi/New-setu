<?php
namespace App\Services;
use App\Models\Application;
use App\Models\ApplicationDocument;
use App\Models\DocumentVaultItem;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
class DocumentsVaultService {
 public function folderName(Application $a): string { $a->loadMissing('customer'); return trim(Str::slug($a->customer?->name ?: 'Customer-'.$a->customer_id,'_'),'_').'_'.Str::slug($a->application_code,'_'); }
 public function syncApplication(Application $a): void {
  $a->loadMissing(['customer','service','product','partner','assignedRm.user','responses.formField','documents']);
  $folder='documents-vault/'.$this->folderName($a); Storage::disk('private')->makeDirectory($folder);
  $name='Application_Form_'.$a->application_code.'.pdf'; $path=$folder.'/'.$name;
  $html=view('pdf.documents-vault.application-form',['application'=>$a])->render();
  Storage::disk('private')->put($path,Pdf::loadHTML($html)->setPaper('a4')->output());
  DocumentVaultItem::updateOrCreate(['application_id'=>$a->id,'source_type'=>'application_form','source_id'=>$a->id],[
   'customer_id'=>$a->customer_id,'folder_name'=>$this->folderName($a),'document_name'=>'Application Form','file_name'=>$name,'file_path'=>$path,'mime_type'=>'application/pdf','size_bytes'=>Storage::disk('private')->size($path),'status'=>'available','uploaded_by'=>$a->created_by,'metadata'=>['generated_at'=>now()->toIso8601String()]
  ]);
  foreach($a->documents as $d) $this->storeApplicationDocument($a,$d,$folder);
 }
 public function storeApplicationDocument(Application $a, ApplicationDocument $d, ?string $folder=null): void {
  $folder??='documents-vault/'.$this->folderName($a); Storage::disk('private')->makeDirectory($folder);
  $ext=pathinfo($d->original_name ?: $d->file_path,PATHINFO_EXTENSION); $label=Str::slug($d->label ?: $d->doc_type ?: 'Document','_'); $name=$label.'_'.$d->id.($ext?'.'.$ext:''); $dest=$folder.'/'.$name;
  if($d->file_path && Storage::disk('private')->exists($d->file_path) && $d->file_path!==$dest) Storage::disk('private')->copy($d->file_path,$dest);
  $exists=Storage::disk('private')->exists($dest) || ($d->file_path && Storage::disk('private')->exists($d->file_path));
  DocumentVaultItem::updateOrCreate(['application_id'=>$a->id,'source_type'=>'application_upload','source_id'=>$d->id],[
   'customer_id'=>$a->customer_id,'folder_name'=>$this->folderName($a),'document_name'=>$d->label ?: $d->doc_type,'file_name'=>$name,'file_path'=>Storage::disk('private')->exists($dest)?$dest:$d->file_path,'mime_type'=>$d->mime_type,'size_bytes'=>$d->size_bytes,'status'=>$exists?'available':'missing','uploaded_by'=>$d->uploaded_by,'metadata'=>['original_name'=>$d->original_name,'application_document_id'=>$d->id]
  ]);
 }
 public function storeRequestedUpload(Application $a,string $name,$file,int $userId,?int $requestId=null): DocumentVaultItem {
  $folder='documents-vault/'.$this->folderName($a); Storage::disk('private')->makeDirectory($folder);
  $label=Str::slug($name,'_') ?: 'document'; $ext=$file->getClientOriginalExtension();
  $filename=$label.'_'.Str::uuid().($ext?'.'.$ext:''); $path=$file->storeAs($folder,$filename,'private');
  if($requestId){
   $item=DocumentVaultItem::where('application_id',$a->id)->where('source_type','requested')->where('status','requested')->findOrFail($requestId);
   $item->forceFill(['document_name'=>$name,'file_name'=>$filename,'file_path'=>$path,'mime_type'=>$file->getMimeType(),'size_bytes'=>$file->getSize(),'status'=>'available','uploaded_by'=>$userId,'metadata'=>array_merge($item->metadata??[],['original_upload_name'=>$file->getClientOriginalName(),'uploaded_at'=>now()->toIso8601String()])])->save();
   return $item;
  }
  return DocumentVaultItem::create(['application_id'=>$a->id,'customer_id'=>$a->customer_id,'folder_name'=>$this->folderName($a),'source_type'=>'vault_upload','document_name'=>$name,'file_name'=>$filename,'file_path'=>$path,'mime_type'=>$file->getMimeType(),'size_bytes'=>$file->getSize(),'status'=>'available','uploaded_by'=>$userId,'metadata'=>['original_upload_name'=>$file->getClientOriginalName()]]);
 }
}
