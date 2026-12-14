<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Application extends Model
{
    use HasFactory;

    protected $table = 'applications';

    protected $guarded = [];

    protected $casts = [
        'service_charge' => 'decimal:2',
        'customer_price' => 'decimal:2',
        'submitted_at' => 'datetime',
        'completed_at' => 'datetime',
        'communication_confirmed_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function customer()
    {
        return $this->belongsTo(Customer::class);
    }

    public function service()
    {
        return $this->belongsTo(Service::class);
    }

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public function partner()
    {
        return $this->belongsTo(Partner::class);
    }

    public function fieldAgent()
    {
        return $this->belongsTo(FieldAgent::class);
    }

    public function assignedRm()
    {
        return $this->belongsTo(RelationshipManager::class, 'assigned_rm_id');
    }

    public function formVersion()
    {
        return $this->belongsTo(FormVersion::class);
    }

    public function responses()
    {
        return $this->hasMany(ApplicationResponse::class);
    }

    public function documents()
    {
        return $this->hasMany(ApplicationDocument::class);
    }

    public function statusHistory()
    {
        return $this->hasMany(ApplicationStatusHistory::class);
    }

    public function remarks()
    {
        return $this->hasMany(ApplicationRemark::class);
    }

    public function assignments()
    {
        return $this->hasMany(ApplicationAssignment::class);
    }

    public function disbursements()
    {
        return $this->hasMany(LoanDisbursement::class);
    }

    public function commissionTransactions()
    {
        return $this->hasMany(CommissionTransaction::class);
    }

    public function createdBy()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function communications()
    {
        return $this->hasMany(ApplicationCommunication::class);
    }

    public function vaultDocuments()
    {
        return $this->hasMany(DocumentVaultItem::class);
    }
}
