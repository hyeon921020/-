import React, { useState } from 'react';
import { OrderRequest, RequestStatus } from '../types';
import { RequestList } from './RequestList';
import { generateOrderAnalysis } from '../services/geminiService';
import { BrainCircuit, Loader2, ListFilter, Download, Upload, Copy, Check } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface AdminDashboardProps {
  requests: OrderRequest[];
  onStatusChange: (id: string, status: RequestStatus) => void;
  onImportData: (data: OrderRequest[]) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ requests, onStatusChange, onImportData }) => {
  const [filter, setFilter] = useState<RequestStatus | 'ALL'>('ALL');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  
  // Data Management State
  const [showDataManage, setShowDataManage] = useState(false);
  const [importText, setImportText] = useState('');
  const [copySuccess, setCopySuccess] = useState(false);

  const filteredRequests = filter === 'ALL' 
    ? requests 
    : requests.filter(r => r.status === filter);

  const pendingCount = requests.filter(r => r.status === RequestStatus.PENDING).length;
  const approvedCount = requests.filter(r => r.status === RequestStatus.APPROVED).length;
  
  // Calculate Total Estimated Budget (Pending + Approved)
  const totalEstimatedBudget = requests
    .filter(r => r.status === RequestStatus.PENDING || r.status === RequestStatus.APPROVED)
    .reduce((sum, r) => sum + ((r.estimatedPrice || 0) * r.quantity), 0);

  const handleAiAnalysis = async () => {
    setIsAnalyzing(true);
    setAiAnalysis(null);
    const result = await generateOrderAnalysis(requests);
    setAiAnalysis(result);
    setIsAnalyzing(false);
  };

  const handleCopyData = () => {
    const dataStr = JSON.stringify(requests, null, 2);
    navigator.clipboard.writeText(dataStr).then(() => {
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    });
  };

  const handleImportData = () => {
    try {
      const data = JSON.parse(importText);
      if (Array.isArray(data)) {
        if (window.confirm('현재 데이터를 덮어쓰고 입력한 데이터로 교체하시겠습니까? 이 작업은 되돌릴 수 없습니다.')) {
          onImportData(data);
          setImportText('');
          alert('데이터가 성공적으로 복원되었습니다.');
          setShowDataManage(false);
        }
      } else {
        alert('올바르지 않은 데이터 형식입니다.');
      }
    } catch (e) {
      alert('JSON 파싱 오류: 올바른 JSON 형식이 아닙니다.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
          <p className="text-sm text-gray-500">주문 예정 금액</p>
          <p className="text-2xl font-bold text-gray-800">₩{totalEstimatedBudget.toLocaleString()}</p>
          <p className="text-xs text-gray-400 mt-1">승인 대기 + 승인됨</p>
        </div>
        <div className="bg-yellow-50 p-4 rounded-xl border border-yellow-100 shadow-sm">
          <p className="text-sm text-yellow-700">승인 대기</p>
          <p className="text-2xl font-bold text-yellow-800">{pendingCount}건</p>
        </div>
        <div className="bg-blue-50 p-4 rounded-xl border border-blue-100 shadow-sm">
          <p className="text-sm text-blue-700">승인됨</p>
          <p className="text-2xl font-bold text-blue-800">{approvedCount}건</p>
        </div>
        <button 
          onClick={handleAiAnalysis}
          disabled={isAnalyzing}
          className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white p-4 rounded-xl shadow-sm hover:shadow-md transition flex flex-col items-center justify-center text-center"
        >
          {isAnalyzing ? (
            <Loader2 className="w-6 h-6 animate-spin mb-1" />
          ) : (
            <BrainCircuit className="w-6 h-6 mb-1" />
          )}
          <span className="text-sm font-medium">
            {isAnalyzing ? "분석 중..." : "AI 스마트 주문 분석"}
          </span>
        </button>
      </div>

      {/* Data Management Section (Toggle) */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <button 
          onClick={() => setShowDataManage(!showDataManage)}
          className="w-full px-4 py-3 bg-gray-50 flex items-center justify-between hover:bg-gray-100 transition"
        >
          <span className="font-semibold text-gray-700 flex items-center gap-2">
            <Download className="w-4 h-4" /> 데이터 백업 및 복원 (다른 컴퓨터 연동)
          </span>
          <span className="text-xs text-gray-500">
            {showDataManage ? '닫기' : '열기'}
          </span>
        </button>
        
        {showDataManage && (
          <div className="p-4 space-y-4 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className="text-sm font-bold text-gray-700 mb-2 flex items-center gap-2">
                  <Upload className="w-4 h-4" /> 현재 데이터 내보내기
                </h4>
                <p className="text-xs text-gray-500 mb-2">
                  아래 버튼을 눌러 현재 데이터를 복사한 후, 다른 컴퓨터나 메신저에 저장하세요.
                </p>
                <button
                  onClick={handleCopyData}
                  className={`w-full py-2 px-4 rounded-lg border flex items-center justify-center gap-2 transition ${
                    copySuccess 
                      ? 'bg-green-50 border-green-200 text-green-700' 
                      : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {copySuccess ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copySuccess ? '복사 완료!' : '데이터 클립보드에 복사'}
                </button>
              </div>

              <div>
                <h4 className="text-sm font-bold text-gray-700 mb-2 flex items-center gap-2">
                  <Download className="w-4 h-4" /> 데이터 불러오기
                </h4>
                <p className="text-xs text-gray-500 mb-2">
                  다른 컴퓨터에서 복사한 JSON 데이터를 아래에 붙여넣고 '불러오기'를 누르세요.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder='[{"id":"...", ...}]'
                    className="flex-1 p-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                  <button
                    onClick={handleImportData}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg text-xs font-bold hover:bg-blue-700 whitespace-nowrap"
                  >
                    불러오기
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* AI Result Area */}
      {aiAnalysis && (
        <div className="bg-white p-6 rounded-xl shadow-md border border-purple-100 animate-fade-in">
          <div className="flex justify-between items-center mb-4 border-b pb-2">
            <h3 className="text-lg font-bold text-purple-800 flex items-center gap-2">
              <BrainCircuit className="w-5 h-5" />
              Gemini 주문 분석 결과
            </h3>
            <button 
              onClick={() => setAiAnalysis(null)}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              닫기
            </button>
          </div>
          <div className="prose prose-sm max-w-none text-gray-700 prose-headings:text-purple-900 prose-strong:text-purple-900">
            <ReactMarkdown>{aiAnalysis}</ReactMarkdown>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {(['ALL', RequestStatus.PENDING, RequestStatus.APPROVED, RequestStatus.ORDERED, RequestStatus.RECEIVED, RequestStatus.REJECTED] as const).map((status) => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition ${
              filter === status 
                ? 'bg-gray-800 text-white shadow-md' 
                : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
            }`}
          >
            {status === 'ALL' ? '전체 보기' : 
              status === RequestStatus.PENDING ? '대기중' :
              status === RequestStatus.APPROVED ? '승인됨' :
              status === RequestStatus.ORDERED ? '주문완료' :
              status === RequestStatus.RECEIVED ? '수령완료' : '반려됨'
            }
          </button>
        ))}
      </div>

      {/* List */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <ListFilter className="w-5 h-5 text-gray-500" />
          <h3 className="text-lg font-bold text-gray-800">요청 목록 관리</h3>
        </div>
        <RequestList 
          requests={filteredRequests} 
          isAdmin={true} 
          onStatusChange={onStatusChange} 
        />
      </div>
    </div>
  );
};