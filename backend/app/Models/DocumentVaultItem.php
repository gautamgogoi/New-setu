<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
class DocumentVaultItem extends Model {
 protected $table='document_vault_items'; protected $guarded=[]; protected $casts=['metadata'=>'array','size_bytes'=>'integer'];
 public function application(): BelongsTo{return $this->belongsTo(Application::class);}
 public function customer(): BelongsTo{return $this->belongsTo(Customer::class);}
 public function uploader(): BelongsTo{return $this->belongsTo(User::class,'uploaded_by');}
}
