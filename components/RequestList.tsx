import React from 'react';
import { OrderRequest, RequestStatus, STATUS_COLORS, STATUS_LABELS, CATEGORY_LABELS } from '../types';
import { CheckCircle, XCircle, ExternalLink, ShoppingCart, Clock, Box, Archive } from 'lucide-react';

interface RequestListProps {
  requests: OrderRequest[];
  isAdmin: boolean;
  onStatusChange?: (id: string, status: RequestStatus) => void;
}

export const RequestList: React.FC<RequestListProps> = ({ requests, isAdmin, onStatusChange }) => {
  // Summary Calculations
  const totalQuantity = requests.reduce((sum, req) => sum + req.quantity, 0);
  const totalPrice = requests.reduce((sum, req) => sum + ((req.estimatedPrice || 0) * req.quantity), 0);

  if (requests.length === 0) {
    return (
      <div className="text-center py-12 bg-white rounded-xl border border-gray-100">
        <p className="text-gray-400">표시할 요청 내역이 없습니다.</p>
      </div>
    );
  }

  // Sort: Pending first, then by date descending
  const sortedRequests = [...requests].sort((a, b) => {
    if (a.status === RequestStatus.PENDING && b.status !== RequestStatus.PENDING) return -1;
    if (a.status !== RequestStatus.PENDING && b.status === RequestStatus.PENDING) return 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const formatCurrency = (amount?: number) => {
    return amount ? `${amount.toLocaleString()}원` : null;
  };

  return (
    <div className="space-y-4">
      {/* Summary Header */}
      <div className="bg-gray-50 px-4 py-2 rounded-lg border border-gray-200 flex justify-between items-center text-sm text-gray-600">
        <span>총 <strong>{requests.length}</strong>건 (수량: {totalQuantity}개)</span>
        <span className="font-bold text-gray-800">합계: {totalPrice.toLocaleString()}원</span>
      </div>

      {sortedRequests.map((req) => (
        <div key={req.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_COLORS[req.status]}`}>
                {STATUS_LABELS[req.status]}
              </span>
              <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                {CATEGORY_LABELS[req.category]}
              </span>
              <span className="text-xs text-gray-400 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {new Date(req.createdAt).toLocaleDateString()}
              </span>
            </div>
            
            <div className="flex items-baseline gap-2 flex-wrap">
              <h3 className="text-lg font-bold text-gray-900">
                {req.itemName} <span className="text-blue-600">x{req.quantity}</span>
              </h3>
              {req.estimatedPrice && (
                <span className="text-sm text-gray-600 font-medium flex items-center gap-1 bg-gray-50 px-2 py-0.5 rounded">
                   <span className="text-gray-400">@</span> {formatCurrency(req.estimatedPrice)}
                   {req.quantity > 1 && (
                     <span className="text-gray-400 text-xs">
                       (합계: {formatCurrency(req.estimatedPrice * req.quantity)})
                     </span>
                   )}
                </span>
              )}
            </div>

            <div className="text-sm text-gray-600 mt-1 flex flex-wrap gap-x-4 gap-y-1">
              <span>요청자: <strong>{req.requesterName}</strong></span>
              {req.url && (
                <a href={req.url} target="_blank" rel="noreferrer" className="text-blue-500 hover:underline flex items-center gap-1">
                  <ExternalLink className="w-3 h-3" /> 링크 확인
                </a>
              )}
            </div>
            {req.note && (
              <p className="text-sm text-gray-500 mt-1 bg-gray-50 p-2 rounded border border-gray-100">
                "{req.note}"
              </p>
            )}
          </div>

          {isAdmin && onStatusChange && (
            <div className="flex items-center gap-2 w-full md:w-auto justify-end">
              {req.status === RequestStatus.PENDING && (
                <>
                  <button
                    onClick={() => onStatusChange(req.id, RequestStatus.APPROVED)}
                    className="px-3 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 text-sm font-medium flex items-center gap-1"
                    title="승인"
                  >
                    <CheckCircle className="w-4 h-4" /> 승인
                  </button>
                  <button
                    onClick={() => onStatusChange(req.id, RequestStatus.REJECTED)}
                    className="px-3 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 text-sm font-medium flex items-center gap-1"
                    title="반려"
                  >
                    <XCircle className="w-4 h-4" /> 반려
                  </button>
                </>
              )}
              {req.status === RequestStatus.APPROVED && (
                <button
                  onClick={() => onStatusChange(req.id, RequestStatus.ORDERED)}
                  className="px-3 py-2 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 text-sm font-medium flex items-center gap-1"
                  title="주문 완료 처리"
                >
                  <ShoppingCart className="w-4 h-4" /> 주문 완료
                </button>
              )}
              {req.status === RequestStatus.ORDERED && (
                <button
                  onClick={() => onStatusChange(req.id, RequestStatus.RECEIVED)}
                  className="px-3 py-2 bg-purple-50 text-purple-600 rounded-lg hover:bg-purple-100 text-sm font-medium flex items-center gap-1"
                  title="물품 수령 확인"
                >
                  <Box className="w-4 h-4" /> 수령 확인
                </button>
              )}
              {(req.status === RequestStatus.ORDERED || req.status === RequestStatus.REJECTED || req.status === RequestStatus.RECEIVED) && (
                 <button
                 onClick={() => onStatusChange(req.id, RequestStatus.PENDING)}
                 className="px-3 py-2 bg-gray-50 text-gray-500 rounded-lg hover:bg-gray-100 text-sm font-medium"
                 title="상태 되돌리기"
               >
                 <Archive className="w-4 h-4" />
               </button>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};