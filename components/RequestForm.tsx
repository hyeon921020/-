import React, { useState } from 'react';
import { Category, OrderRequest, RequestStatus, CATEGORY_LABELS } from '../types';
import { Plus, Send, Calculator } from 'lucide-react';

interface RequestFormProps {
  onSubmit: (request: Omit<OrderRequest, 'id' | 'status' | 'createdAt'>) => void;
}

export const RequestForm: React.FC<RequestFormProps> = ({ onSubmit }) => {
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<Category>(Category.SNACK);
  const [quantity, setQuantity] = useState(1);
  const [estimatedPrice, setEstimatedPrice] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName || !requesterName) return;

    onSubmit({
      itemName,
      category,
      quantity,
      requesterName,
      url,
      note,
      estimatedPrice: estimatedPrice ? parseInt(estimatedPrice.replace(/,/g, ''), 10) : undefined
    });

    // Reset form partial
    setItemName('');
    setQuantity(1);
    setEstimatedPrice('');
    setUrl('');
    setNote('');
    // requesterName stays for convenience
    alert('요청이 등록되었습니다!');
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
      <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center gap-2">
        <Plus className="w-5 h-5 text-blue-600" />
        새 물품 요청하기
      </h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">물품명 <span className="text-red-500">*</span></label>
            <input
              type="text"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="예: 맥심 모카골드, A4 용지"
              className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">카테고리</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as Category)}
              className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
            >
              {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">수량</label>
            <input
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
              className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">예상 단가 (원)</label>
            <div className="relative">
              <input
                type="number"
                min="0"
                step="100"
                value={estimatedPrice}
                onChange={(e) => setEstimatedPrice(e.target.value)}
                placeholder="예: 5000"
                className="w-full p-2 pl-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
              <span className="absolute left-3 top-2.5 text-gray-400 text-sm">₩</span>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">요청자 성함 <span className="text-red-500">*</span></label>
            <input
              type="text"
              required
              value={requesterName}
              onChange={(e) => setRequesterName(e.target.value)}
              placeholder="홍길동"
              className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">구매 링크 (선택)</label>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">비고 / 사유 (선택)</label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="특정 브랜드 선호, 급한 요청 등"
            rows={2}
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm resize-none"
          />
        </div>

        <button
          type="submit"
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-lg transition flex items-center justify-center gap-2"
        >
          <Send className="w-4 h-4" />
          요청 등록하기
        </button>
      </form>
    </div>
  );
};