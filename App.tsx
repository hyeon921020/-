
import React, { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { OrderRequest, RequestStatus, Category, CATEGORY_LABELS, FirebaseConfig } from './types';
import { RequestForm } from './components/RequestForm';
import { RequestList } from './components/RequestList';
import { AdminDashboard } from './components/AdminDashboard';
import { LayoutGrid, User, PackageSearch, Download, X, Monitor, Smartphone, Share, Settings, Cloud, Save, Info, Check, Loader2, Copy, Link as LinkIcon, Rocket, AlertTriangle, Globe, Github } from 'lucide-react';
import { initializeFirebase, subscribeToRequests, saveRequestToCloud, updateRequestStatusInCloud, bulkUploadToCloud } from './services/firebaseService';

const STORAGE_KEY = 'office_supply_requests';
const FIREBASE_CONFIG_KEY = 'office_supply_firebase_config';

function App() {
  const [mode, setMode] = useState<'EMPLOYEE' | 'ADMIN'>('EMPLOYEE');
  const [requests, setRequests] = useState<OrderRequest[]>([]);
  const [employeeCategoryFilter, setEmployeeCategoryFilter] = useState<Category | 'ALL'>('ALL');
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallModal, setShowInstallModal] = useState(false);
  
  // Settings & Cloud Sync State
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'CLOUD' | 'DEPLOY'>('CLOUD'); // Tab state
  const [firebaseConfig, setFirebaseConfig] = useState<FirebaseConfig | null>(null);
  const [isCloudMode, setIsCloudMode] = useState(false);
  const [configInput, setConfigInput] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);

  // Share/Invite State
  const [showShareModal, setShowShareModal] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  // Load Local Data & Config on Mount
  useEffect(() => {
    // Load Config
    const savedConfig = localStorage.getItem(FIREBASE_CONFIG_KEY);
    if (savedConfig) {
      try {
        const parsed = JSON.parse(savedConfig);
        setFirebaseConfig(parsed);
        setConfigInput(JSON.stringify(parsed, null, 2));
        // Use self-invoking async function for initialization check
        (async () => {
          const result = await initializeFirebase(parsed);
          if (result.success) {
            setIsCloudMode(true);
          }
        })();
      } catch (e) {
        console.error("Failed to parse firebase config", e);
      }
    }

    // Load Local Requests (only if not immediately switching to cloud, logic handled below)
    const savedRequests = localStorage.getItem(STORAGE_KEY);
    if (savedRequests && !savedConfig) {
      try {
        setRequests(JSON.parse(savedRequests));
      } catch (e) {
        console.error("Failed to parse local requests", e);
      }
    }
  }, []);

  // Cloud Sync Effect
  useEffect(() => {
    if (isCloudMode && firebaseConfig) {
      const unsubscribe = subscribeToRequests((cloudRequests) => {
        setRequests(cloudRequests);
      });
      return () => unsubscribe();
    }
  }, [isCloudMode, firebaseConfig]);

  // Local Storage Fallback (Only save to local if NOT in cloud mode)
  useEffect(() => {
    if (!isCloudMode) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
    }
  }, [requests, isCloudMode]);

  // PWA Install Prompt Listener
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      setShowInstallModal(true);
      return;
    }
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const handleSaveConfig = async () => {
    if (!configInput.trim()) {
      alert('설정 코드를 입력해주세요.');
      return;
    }

    setIsConnecting(true);
    let config: any;

    try {
      // 1. Pre-process: Remove comments and cleanup whitespace
      let rawInput = configInput
        .replace(/\/\/.*$/gm, '') // Remove single line comments
        .replace(/\/\*[\s\S]*?\*\//g, '') // Remove multi line comments
        .trim();

      // 2. Extract content between braces if user pasted full file
      const firstBrace = rawInput.indexOf('{');
      const lastBrace = rawInput.lastIndexOf('}');
      
      let objectContent = rawInput;
      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        // If braces exist, use them
        objectContent = rawInput.substring(firstBrace, lastBrace + 1);
      } else if (firstBrace === -1) {
        // If no braces, user pasted just content (apiKey: "...", etc), so wrap it
        objectContent = `{ ${rawInput} }`;
      }

      // 3. Robust Parsing using Function constructor
      // This handles "apiKey: '...'" (no quotes on key), trailing commas, etc. better than JSON.parse
      try {
        // We use new Function to return the object literal. 
        // It's like eval but scoped. Safe enough for client-side config input.
        const parseFn = new Function(`return ${objectContent};`);
        config = parseFn();
      } catch (syntaxError: any) {
        // If that fails, try strict JSON parse as fallback (rare)
        config = JSON.parse(objectContent);
      }

      // 4. Validation
      if (!config || typeof config !== 'object') {
        throw new Error('코드가 올바른 객체 형식이 아닙니다.');
      }
      if (!config.apiKey) throw new Error('apiKey가 누락되었습니다.');
      if (!config.projectId) throw new Error('projectId가 누락되었습니다.');

      // 5. Initialize
      const result = await initializeFirebase(config);
      
      if (result.success) {
        setFirebaseConfig(config);
        localStorage.setItem(FIREBASE_CONFIG_KEY, JSON.stringify(config));
        setIsCloudMode(true);
        
        // Ask to migrate local data
        if (requests.length > 0 && confirm('로컬(현재 컴퓨터)에 저장된 데이터를 클라우드로 업로드하시겠습니까?')) {
          await bulkUploadToCloud(requests);
          alert('데이터 업로드가 완료되었습니다! 이제 모든 기기에서 확인 가능합니다.');
        } else {
          alert('클라우드 연결 성공! 이제 데이터가 동기화됩니다.');
        }
        setShowSettingsModal(false);
      } else {
        alert(`Firebase 연결 실패:\n${result.error}\n\n설정 코드를 다시 확인해주세요.`);
      }

    } catch (e: any) {
      console.error("Config Parsing/Connection Error:", e);
      alert(`설정 오류 발생:\n${e.message}\n\n코드를 정확히 복사했는지 확인해주세요.`);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnectCloud = () => {
    if (confirm('클라우드 연결을 해제하시겠습니까? 이후에는 이 컴퓨터만의 로컬 데이터를 사용합니다.')) {
      setIsCloudMode(false);
      setFirebaseConfig(null);
      localStorage.removeItem(FIREBASE_CONFIG_KEY);
      setConfigInput('');
      // Reload page to clear memory/listeners cleanly
      window.location.reload();
    }
  };

  const handleNewRequest = (newReq: Omit<OrderRequest, 'id' | 'status' | 'createdAt'>) => {
    const request: OrderRequest = {
      ...newReq,
      id: uuidv4(),
      status: RequestStatus.PENDING,
      createdAt: new Date().toISOString(),
    };

    if (isCloudMode) {
      saveRequestToCloud(request);
    } else {
      setRequests((prev) => [request, ...prev]);
    }
  };

  const handleStatusChange = (id: string, status: RequestStatus) => {
    if (isCloudMode) {
      updateRequestStatusInCloud(id, { status });
    } else {
      setRequests((prev) => 
        prev.map(req => req.id === id ? { ...req, status } : req)
      );
    }
  };

  const handleImportData = (data: OrderRequest[]) => {
    if (isCloudMode) {
      if (confirm('클라우드 모드입니다. 불러온 데이터를 클라우드에 덮어쓰시겠습니까?')) {
        bulkUploadToCloud(data);
      }
    } else {
      setRequests(data);
    }
  };

  const copyToClipboard = (text: string, type: 'URL' | 'CONFIG') => {
    navigator.clipboard.writeText(text).then(() => {
      setCopyFeedback(type);
      setTimeout(() => setCopyFeedback(null), 2000);
    });
  };

  // Filter logic for employee view
  const getEmployeeViewRequests = () => {
    let filtered = requests;
    if (employeeCategoryFilter !== 'ALL') {
      filtered = filtered.filter(r => r.category === employeeCategoryFilter);
    }
    return filtered.slice(0, 20); 
  };

  const employeeViewRequests = getEmployeeViewRequests();

  // Helper to detect unusable URLs
  const isPreviewUrl = window.location.protocol === 'blob:' || 
                       window.location.hostname === 'localhost' || 
                       window.location.hostname === '127.0.0.1';

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Navigation Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`${isCloudMode ? 'bg-indigo-600' : 'bg-blue-600'} p-1.5 rounded-lg transition-colors`}>
              {isCloudMode ? <Cloud className="w-5 h-5 text-white" /> : <PackageSearch className="w-5 h-5 text-white" />}
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900 tracking-tight hidden sm:block">OfficeSupply Flow</h1>
              <h1 className="text-xl font-bold text-gray-900 tracking-tight sm:hidden">OS Flow</h1>
              {isCloudMode && <span className="text-[10px] bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded-full font-bold block w-fit -mt-1">Cloud Sync On</span>}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={handleInstallClick}
              className="p-2 text-gray-600 hover:bg-gray-100 rounded-full transition-all sm:px-3 sm:py-1.5 sm:border sm:border-blue-200 sm:bg-blue-50 sm:text-blue-700 sm:rounded-md sm:hover:bg-blue-100 flex items-center gap-2"
              title="앱 설치"
            >
              <Download className="w-5 h-5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline text-sm font-bold">앱 설치</span>
            </button>

            <div className="flex bg-gray-100 p-1 rounded-lg mr-1">
              <button
                onClick={() => setMode('EMPLOYEE')}
                className={`px-2 sm:px-4 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-2 ${
                  mode === 'EMPLOYEE' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <User className="w-4 h-4" />
                <span className="hidden sm:inline">직원</span>
              </button>
              <button
                onClick={() => setMode('ADMIN')}
                className={`px-2 sm:px-4 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-2 ${
                  mode === 'ADMIN' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span className="hidden sm:inline">관리자</span>
              </button>
            </div>

            {/* Share Button */}
            <button
               onClick={() => setShowShareModal(true)}
               className="p-2 px-3 rounded-full sm:rounded-lg transition-colors flex items-center gap-2 text-gray-600 bg-gray-50 hover:bg-gray-100"
               title="동료 초대하기"
            >
               <Share className="w-5 h-5" />
               <span className="hidden sm:inline text-sm font-medium">초대</span>
            </button>

            {/* Settings Button */}
            <button
              onClick={() => setShowSettingsModal(true)}
              className={`p-2 px-3 rounded-full sm:rounded-lg transition-colors flex items-center gap-2 ${isCloudMode ? 'text-indigo-600 bg-indigo-50 hover:bg-indigo-100' : 'text-gray-600 bg-gray-50 hover:bg-gray-100'}`}
              title="설정 및 동기화"
            >
              <Settings className="w-5 h-5" />
              <span className="hidden sm:inline text-sm font-medium">설정</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        {mode === 'EMPLOYEE' ? (
          <div className="space-y-8">
            <section>
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-gray-800 mb-2">안녕하세요! 👋</h2>
                <p className="text-gray-600">필요한 사무용품이나 간식이 있다면 언제든지 요청해주세요.</p>
              </div>
              <RequestForm onSubmit={handleNewRequest} />
            </section>

            <section>
              <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${isCloudMode ? 'bg-indigo-500' : 'bg-green-500'}`}></div>
                  요청 현황 {isCloudMode && <span className="text-xs font-normal text-gray-500">(실시간 동기화 중)</span>}
                </h3>
                
                {/* Category Filter Tabs */}
                <div className="flex bg-gray-100 p-1 rounded-lg overflow-x-auto max-w-full">
                   <button
                    onClick={() => setEmployeeCategoryFilter('ALL')}
                    className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition ${
                      employeeCategoryFilter === 'ALL' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    전체
                  </button>
                  {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => setEmployeeCategoryFilter(key as Category)}
                      className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition ${
                        employeeCategoryFilter === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <RequestList requests={employeeViewRequests} isAdmin={false} />
            </section>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-2">총무팀 관리 대시보드 🛠️</h2>
              <p className="text-gray-600">직원들의 요청을 검토하고, AI를 통해 월간 주문 목록을 정리하세요.</p>
              {isCloudMode && (
                <p className="text-sm text-indigo-600 mt-2 flex items-center gap-1">
                  <Cloud className="w-4 h-4" />
                  클라우드 동기화 사용 중 (모든 기기 공유)
                </p>
              )}
            </div>
            <AdminDashboard 
              requests={requests} 
              onStatusChange={handleStatusChange}
              onImportData={handleImportData}
            />
          </div>
        )}
      </main>

      {/* Settings & Cloud Sync Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center">
              <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <Settings className="w-6 h-6 text-gray-700" />
                설정
              </h3>
              <button onClick={() => setShowSettingsModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Settings Tabs */}
            <div className="flex border-b border-gray-200">
              <button
                onClick={() => setSettingsTab('CLOUD')}
                className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors flex items-center justify-center gap-2 ${
                  settingsTab === 'CLOUD' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <Cloud className="w-4 h-4" />
                클라우드 동기화
              </button>
              <button
                onClick={() => setSettingsTab('DEPLOY')}
                className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors flex items-center justify-center gap-2 ${
                  settingsTab === 'DEPLOY' ? 'border-purple-600 text-purple-600' : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <Rocket className="w-4 h-4" />
                앱 배포 가이드
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
              {settingsTab === 'CLOUD' ? (
                isCloudMode ? (
                  <div className="text-center py-8">
                    <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Cloud className="w-8 h-8" />
                    </div>
                    <h4 className="text-xl font-bold text-gray-800 mb-2">클라우드 연결됨</h4>
                    <p className="text-gray-600 mb-6">
                      현재 Firebase 데이터베이스와 실시간으로 동기화되고 있습니다.<br/>
                      다른 컴퓨터에서도 같은 설정을 입력하면 데이터가 공유됩니다.
                    </p>
                    <button
                      onClick={handleDisconnectCloud}
                      className="px-6 py-2 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 font-medium transition"
                    >
                      연결 해제하기
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                      <h5 className="font-bold text-blue-800 flex items-center gap-2 mb-2">
                        <Info className="w-4 h-4" />
                        클라우드 동기화란?
                      </h5>
                      <p className="text-sm text-blue-700">
                        기본적으로 데이터는 현재 컴퓨터에만 저장됩니다. <br/>
                        무료 Firebase 데이터베이스를 연결하면 <strong>여러 컴퓨터와 스마트폰에서 동시에 접속하여 데이터를 공유</strong>할 수 있습니다.
                      </p>
                    </div>

                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                      <div className="bg-gray-50 px-4 py-2 font-bold text-gray-700 text-sm">초보자 가이드: 5분 만에 무료 DB 만들기</div>
                      <div className="p-4 text-sm text-gray-600 space-y-3 leading-relaxed">
                        <ol className="list-decimal list-inside space-y-2">
                          <li><a href="https://console.firebase.google.com/" target="_blank" rel="noreferrer" className="text-blue-600 hover:underline font-bold">Firebase 콘솔</a>에 로그인 후 <strong>"프로젝트 만들기"</strong>를 눌러 계속 진행하여 생성합니다.</li>
                          <li>프로젝트 메인 화면 중앙의 <strong>iOS+, Android, Web( &lt;/&gt; ) 아이콘</strong> 중 <strong>&lt;/&gt;(웹)</strong> 아이콘을 클릭합니다.</li>
                          <li>'앱 닉네임'을 입력하고 '앱 등록'을 누릅니다.</li>
                          <li>
                            <strong>여기가 핵심입니다!</strong> 화면 아래 'Firebase SDK 추가' 항목에서<br/>
                            <strong>[npm]</strong> 대신 <strong>[구성(Config)]</strong> 혹은 <strong>[CDN]</strong>을 선택해야 코드가 보입니다.<br/>
                            (안 보이면: 좌측 상단 톱니바퀴 &gt; 프로젝트 설정 &gt; 맨 아래 '내 앱' &gt; 'SDK 설정 및 구성'에서 <strong>'구성(Config)'</strong> 선택)
                          </li>
                          <li>
                            <code>const firebaseConfig = {'{ ... }'};</code> 부분에서<br/>
                            <strong>중괄호 {'{'} 부터 {'}'} 까지의 내용만</strong> 복사하세요. (API Key 등이 들어있는 부분)
                          </li>
                          <li>
                            <strong>마지막 단계:</strong> 좌측 메뉴 <strong>[빌드] - [Firestore Database]</strong> 클릭 &gt; <strong>"데이터베이스 만들기"</strong> &gt; <strong>"테스트 모드에서 시작"</strong> 선택 후 생성합니다.
                          </li>
                          <li>이제 복사한 코드를 아래 입력창에 붙여넣고, <strong>바로 아래 파란색 "설정 저장 및 연결" 버튼</strong>을 누르면 끝입니다!</li>
                        </ol>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-gray-700 mb-2">
                        Firebase 설정 코드 붙여넣기
                      </label>
                      <textarea
                        value={configInput}
                        onChange={(e) => setConfigInput(e.target.value)}
                        placeholder={'apiKey: "AIzaSy...",\nauthDomain: "...",\nprojectId: "..."\n...'}
                        className="w-full h-40 p-3 text-sm font-mono bg-gray-800 text-gray-100 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                      />
                      <p className="text-xs text-gray-500 mt-2 text-right">
                        * Firebase 콘솔의 firebaseConfig 내용을 그대로 붙여넣으세요. (따옴표가 없어도 자동 변환됩니다)
                      </p>
                    </div>

                    <button
                      onClick={handleSaveConfig}
                      disabled={isConnecting}
                      className={`w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-lg transition flex items-center justify-center gap-2 ${isConnecting ? 'opacity-70 cursor-wait' : ''}`}
                    >
                      {isConnecting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          연결 중...
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          설정 저장 및 연결
                        </>
                      )}
                    </button>
                  </div>
                )
              ) : (
                <div className="space-y-6 animate-in fade-in duration-200">
                  
                  {/* GitHub Warning Box */}
                  <div className="bg-yellow-50 border border-yellow-100 rounded-xl p-4 flex gap-3 items-start">
                    <div className="bg-yellow-100 p-2 rounded-full shrink-0">
                      <Github className="w-6 h-6 text-yellow-700" />
                    </div>
                    <div>
                      <h4 className="font-bold text-yellow-800 mb-1">Q. 배포 사이트 목록에 프로젝트가 안 떠요!</h4>
                      <p className="text-sm text-yellow-700 mb-2">
                        Vercel이나 Netlify는 내 컴퓨터가 아니라 <strong>GitHub 저장소</strong>에 있는 코드를 가져와서 보여줍니다.<br/>
                        아직 코드를 GitHub에 올리지 않았다면 목록에 뜨지 않습니다.
                      </p>
                      <div className="bg-white/50 p-2 rounded text-xs text-yellow-800 font-bold">
                        해결 방법: 화면 상단 또는 메뉴에 있는 <span className="bg-black text-white px-1.5 py-0.5 rounded mx-1">Sync to GitHub</span> 혹은 <span className="bg-black text-white px-1.5 py-0.5 rounded mx-1">Create Repository</span> 버튼을 눌러 코드를 먼저 저장하세요.
                      </div>
                    </div>
                  </div>

                  <div className="bg-purple-50 p-5 rounded-xl border border-purple-100">
                    <h3 className="font-bold text-purple-900 text-lg mb-2 flex items-center gap-2">
                      <Globe className="w-5 h-5" />
                      왜 배포(Deploy)가 필요한가요?
                    </h3>
                    <p className="text-purple-800 text-sm leading-relaxed">
                      현재 보고 계신 주소(<code>localhost</code> 혹은 <code>blob:...</code>)는 개발용 <strong>임시 주소</strong>입니다.<br/>
                      이 주소를 동료에게 보내면 연결되지 않습니다.<br/><br/>
                      누구나 접속할 수 있는 <strong>진짜 인터넷 주소(URL)</strong>를 만들려면 앱을 인터넷 공간에 올리는 '배포' 과정이 필요합니다.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <h4 className="font-bold text-gray-800">추천 배포 방법 (무료)</h4>
                    
                    <div className="border rounded-xl p-4 hover:shadow-md transition">
                      <div className="flex justify-between items-start mb-2">
                        <h5 className="font-bold text-gray-900">1. AI 빌더(현재 사이트) 자체 배포 기능</h5>
                        <span className="bg-green-100 text-green-800 text-xs font-bold px-2 py-1 rounded">가장 쉬움</span>
                      </div>
                      <p className="text-sm text-gray-600 mb-2">
                        지금 사용 중인 웹사이트 제작 도구의 우측 상단을 확인하세요.<br/>
                        <strong>[Publish], [Deploy], [배포]</strong> 버튼이 있다면 그것을 누르는 게 제일 빠릅니다.
                      </p>
                    </div>

                    <div className="border rounded-xl p-4 hover:shadow-md transition">
                      <div className="flex justify-between items-start mb-2">
                        <h5 className="font-bold text-gray-900">2. Netlify Drop (파일 업로드 방식)</h5>
                      </div>
                      <ol className="list-decimal list-inside text-sm text-gray-600 space-y-1">
                        <li>현재 프로젝트 코드를 다운로드 받습니다. (Download ZIP)</li>
                        <li>터미널에서 <code>npm run build</code>를 실행하여 <code>dist</code> 폴더를 만듭니다.</li>
                        <li><a href="https://app.netlify.com/drop" target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">Netlify Drop</a> 사이트에 접속합니다.</li>
                        <li><code>dist</code> 폴더를 드래그해서 놓으면 1분 만에 주소가 생성됩니다.</li>
                      </ol>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Share/Invite Modal */}
      {showShareModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full p-6 relative">
            <button 
              onClick={() => setShowShareModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
            >
              <X className="w-6 h-6" />
            </button>

            <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Share className="w-6 h-6 text-blue-600" />
              다른 컴퓨터(동료) 초대하기
            </h3>

            <p className="text-sm text-gray-600 mb-6">
              다른 컴퓨터에서도 <strong>똑같은 주문 내역</strong>을 보려면 아래 <strong>두 가지</strong>를 전달해주세요.
            </p>

            <div className="space-y-6">
              {/* Step 1: URL */}
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">1단계: 접속 주소 보내기</label>
                
                {isPreviewUrl ? (
                   <div className="bg-red-50 border border-red-100 rounded-lg p-4">
                     <div className="flex items-start gap-3">
                       <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                       <div>
                         <h4 className="text-sm font-bold text-red-700 mb-1">공유할 수 없는 주소입니다!</h4>
                         <p className="text-xs text-red-600 mb-3">
                           현재 주소(<code>{window.location.protocol}//...</code>)는 개발자님만 볼 수 있는 임시 주소입니다. 다른 사람은 접속할 수 없습니다.
                         </p>
                         <button 
                           onClick={() => {
                             setShowShareModal(false);
                             setSettingsTab('DEPLOY');
                             setShowSettingsModal(true);
                           }}
                           className="text-xs bg-red-100 text-red-800 px-3 py-1.5 rounded-md font-bold hover:bg-red-200 transition flex items-center gap-1"
                         >
                           <Rocket className="w-3 h-3" />
                           공유 가능한 주소 만드는 법 보기
                         </button>
                       </div>
                     </div>
                   </div>
                ) : (
                  <div className="flex gap-2">
                    <div className="flex-1 p-3 bg-gray-100 rounded-lg text-sm text-gray-700 truncate border border-gray-200">
                      {window.location.href}
                    </div>
                    <button
                      onClick={() => copyToClipboard(window.location.href, 'URL')}
                      className="bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 flex items-center gap-2 min-w-[100px] justify-center"
                    >
                      {copyFeedback === 'URL' ? <Check className="w-4 h-4 text-green-600" /> : <LinkIcon className="w-4 h-4" />}
                      {copyFeedback === 'URL' ? '복사됨' : '주소 복사'}
                    </button>
                  </div>
                )}
              </div>

              {/* Step 2: Config */}
              <div className={isPreviewUrl ? 'opacity-50 pointer-events-none' : ''}>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">2단계: 설정 코드 보내기 (필수!)</label>
                {isCloudMode && firebaseConfig ? (
                  <div className="space-y-2">
                    <p className="text-xs text-gray-500">
                      이 코드를 복사해서 동료에게 보내주세요. (카톡, 메일 등)
                    </p>
                    <div className="flex gap-2">
                       <div className="flex-1 p-3 bg-gray-800 rounded-lg text-xs font-mono text-gray-300 h-20 overflow-hidden relative">
                         <div className="absolute inset-0 bg-gradient-to-b from-transparent to-gray-900/50"></div>
                         {JSON.stringify(firebaseConfig, null, 2)}
                       </div>
                       <button
                        onClick={() => copyToClipboard(JSON.stringify(firebaseConfig, null, 2), 'CONFIG')}
                        className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 flex-col justify-center min-w-[100px]"
                      >
                        {copyFeedback === 'CONFIG' ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                        <span className="text-xs">{copyFeedback === 'CONFIG' ? '복사완료' : '코드 복사'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-yellow-50 border border-yellow-100 p-4 rounded-lg text-sm text-yellow-800 flex gap-2">
                    <Info className="w-5 h-5 shrink-0" />
                    <div>
                      아직 클라우드 연결이 안 되어 있습니다.<br/>
                      먼저 <strong>설정(톱니바퀴)</strong> 메뉴에서 Firebase 연결을 완료해야 공유할 수 있습니다.
                    </div>
                  </div>
                )}
              </div>

              {/* Step 3: Instruction */}
              <div className="bg-blue-50 p-4 rounded-lg text-sm text-blue-800">
                <strong>받으시는 분은 이렇게 하세요:</strong>
                <ol className="list-decimal list-inside mt-2 space-y-1 text-blue-700">
                  <li>보내드린 <strong>주소</strong>로 접속하세요.</li>
                  <li>우측 상단 <strong>설정(톱니바퀴)</strong> 버튼을 누르세요.</li>
                  <li><strong>설정 코드</strong>를 붙여넣고 '연결'을 누르면 끝!</li>
                  <li>(선택) '앱 설치' 버튼을 눌러 바탕화면에 추가하세요.</li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual Install Instructions Modal */}
      {showInstallModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 relative">
            <button 
              onClick={() => setShowInstallModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
            >
              <X className="w-6 h-6" />
            </button>
            
            <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Download className="w-5 h-5 text-blue-600" />
              앱 설치 안내
            </h3>
            
            <p className="text-sm text-gray-600 mb-6">
              현재 브라우저에서 자동 설치 팝업이 지원되지 않거나 이미 설치되어 있을 수 있습니다. 아래 방법으로 수동 설치해주세요.
            </p>

            <div className="space-y-4">
              <div className="flex gap-4 items-start p-3 bg-gray-50 rounded-lg">
                <div className="bg-white p-2 rounded shadow-sm">
                  <Monitor className="w-5 h-5 text-gray-700" />
                </div>
                <div>
                  <p className="font-bold text-gray-800 text-sm">PC (Chrome/Edge)</p>
                  <p className="text-xs text-gray-500 mt-1">
                    브라우저 주소창 우측의 <strong>모니터/앱 아이콘</strong>을 클릭하여 설치하세요.
                  </p>
                </div>
              </div>

              <div className="flex gap-4 items-start p-3 bg-gray-50 rounded-lg">
                <div className="bg-white p-2 rounded shadow-sm">
                  <Smartphone className="w-5 h-5 text-gray-700" />
                </div>
                <div>
                  <p className="font-bold text-gray-800 text-sm">Mobile (Android Chrome)</p>
                  <p className="text-xs text-gray-500 mt-1">
                    우측 상단 메뉴(점 3개) <span className="text-gray-400">⋮</span> &gt; <strong>'앱 설치'</strong> 또는 <strong>'홈 화면에 추가'</strong>를 선택하세요.
                  </p>
                </div>
              </div>

              <div className="flex gap-4 items-start p-3 bg-gray-50 rounded-lg">
                <div className="bg-white p-2 rounded shadow-sm">
                  <Share className="w-5 h-5 text-gray-700" />
                </div>
                <div>
                  <p className="font-bold text-gray-800 text-sm">iPhone (Safari)</p>
                  <p className="text-xs text-gray-500 mt-1">
                    하단 <strong>공유 버튼</strong> &gt; <strong>'홈 화면에 추가'</strong>를 선택하세요.
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowInstallModal(false)}
              className="w-full mt-6 bg-gray-900 text-white py-3 rounded-lg font-bold hover:bg-gray-800 transition"
            >
              확인했습니다
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
