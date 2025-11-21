
export enum RequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  ORDERED = 'ORDERED',
  RECEIVED = 'RECEIVED', // 수령 완료 추가
  REJECTED = 'REJECTED'
}

export enum Category {
  SNACK = 'SNACK', // 간식
  OFFICE_SUPPLY = 'OFFICE_SUPPLY', // 사무용품
  CONSUMABLE = 'CONSUMABLE', // 소모품 (휴지, 물티슈 등)
  ELECTRONICS = 'ELECTRONICS', // 전자기기/주변기기
  OTHER = 'OTHER' // 기타
}

export interface OrderRequest {
  id: string;
  itemName: string;
  category: Category;
  quantity: number;
  requesterName: string;
  status: RequestStatus;
  createdAt: string; // ISO string
  url?: string;
  note?: string;
  estimatedPrice?: number;
}

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export const CATEGORY_LABELS: Record<Category, string> = {
  [Category.SNACK]: '간식/음료',
  [Category.OFFICE_SUPPLY]: '사무용품 (펜/노트)',
  [Category.CONSUMABLE]: '생활 소모품',
  [Category.ELECTRONICS]: '전자기기/주변기기',
  [Category.OTHER]: '기타',
};

export const STATUS_LABELS: Record<RequestStatus, string> = {
  [RequestStatus.PENDING]: '승인 대기',
  [RequestStatus.APPROVED]: '승인됨',
  [RequestStatus.ORDERED]: '주문 완료',
  [RequestStatus.RECEIVED]: '수령 완료',
  [RequestStatus.REJECTED]: '반려됨',
};

export const STATUS_COLORS: Record<RequestStatus, string> = {
  [RequestStatus.PENDING]: 'bg-yellow-100 text-yellow-800',
  [RequestStatus.APPROVED]: 'bg-blue-100 text-blue-800',
  [RequestStatus.ORDERED]: 'bg-green-100 text-green-800',
  [RequestStatus.RECEIVED]: 'bg-purple-100 text-purple-800',
  [RequestStatus.REJECTED]: 'bg-red-100 text-red-800',
};
