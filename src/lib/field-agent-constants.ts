export const INDIAN_STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Himachal Pradesh",
  "Haryana",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Lakshadweep",
  "Ladakh",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
] as const;

export const DOCUMENT_TYPES = [
  { value: "pan_card", label: "PAN card" },
  { value: "aadhaar", label: "Aadhaar card" },
  { value: "shop_licence", label: "Shop / business licence" },
  { value: "bank_passbook", label: "Bank passbook" },
  { value: "address_proof", label: "Address proof" },
  { value: "centre_photo", label: "Centre photograph" },
  { value: "other", label: "Other document" },
] as const;

export const BUSINESS_TYPES = [
  { value: "RETAIL_CENTRE", label: "Retail service centre" },
  { value: "CSC", label: "Common service centre (CSC)" },
  { value: "BANKING_CORRESPONDENT", label: "Banking correspondent" },
  { value: "MICRO_ATM", label: "Micro ATM / AePS centre" },
  { value: "INSURANCE_AGENT", label: "Insurance agent" },
  { value: "LOAN_CENTRE", label: "Loan / credit point" },
  { value: "TELECOM_POINT", label: "Telecom / recharge point" },
  { value: "EGOVERNANCE", label: "e-Governance / Aadhaar centre" },
  { value: "PAYMENT_POINT", label: "Payment / BBPS point" },
] as const;

export const VISIT_RESULTS = [
  { value: "Successful", label: "Successful" },
  { value: "Documents Collected", label: "Documents collected" },
  { value: "Follow-up Required", label: "Follow-up required" },
  { value: "Centre Not Available", label: "Centre not available" },
  { value: "Owner Unavailable", label: "Owner unavailable" },
  { value: "Payment Discussion", label: "Payment discussion" },
] as const;

export const FOLLOW_UP_PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
] as const;

export const LEAD_STATUSES = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "in_process", label: "In process" },
  { value: "approved", label: "Approved" },
  { value: "converted", label: "Converted" },
  { value: "rejected", label: "Rejected" },
] as const;
