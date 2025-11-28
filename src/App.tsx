import React, { useState, useEffect } from 'react';
import { Calculator, Clock, TrendingUp, Target, Save, RotateCcw } from 'lucide-react';

// 根據提供的圖片轉錄的經驗值表 (累積經驗值)
// Index 對應 Level (0 處為 null 或佔位符)
const EXP_TABLE = [
  0, // placeholder for index 0
  0, 2443, 2760, 3118, 3523, 3980, 4497, 5081, 5741, 6487, // 1-10
  7330, 8282, 9358, 10574, 11948, 13501, 15256, 17239, 19480, 22012, // 11-20
  24873, 28106, 31759, 35887, 40552, 45823, 51779, 58510, 66116, 74711, // 21-30
  84423, 95397, 107798, 121811, 137646, 155539, 175759, 198607, 224425, 253600, // 31-40
  286568, 323821, 365917, 413486, 467239, 527980, 596617, 674177, 761820, 860856, // 41-50
  1058852, 2117366, 3112529, 4575417, 6725863, 9887019, 14533917, 21364858, 31406342, 46167322, // 51-60
  52630747, 59999051, 68398918, 77974766, 88891233, 101336006, 115523046, 131696273, 150133750, 171152475, // 61-70
  193402296, 218544594, 246955391, 279059591, 315337337, 356331190, 402654244, 454999295, 514149203, 580988599 // 71-80
];

const MAX_LEVEL = 80;

const App = () => {
  // 設置初始時間為當前時間的一小時前，結束時間為現在
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

  const formatDateTimeLocal = (date) => {
    const offset = date.getTimezoneOffset();
    const adjustedDate = new Date(date.getTime() - (offset * 60 * 1000));
    return adjustedDate.toISOString().slice(0, 16);
  };

  const [startTime, setStartTime] = useState(formatDateTimeLocal(oneHourAgo));
  const [endTime, setEndTime] = useState(formatDateTimeLocal(now));
  
  const [startLv, setStartLv] = useState(1);
  const [startPct, setStartPct] = useState(0);
  const [endLv, setEndLv] = useState(1);
  const [endPct, setEndPct] = useState(0);

  const [results, setResults] = useState(null);
  const [error, setError] = useState('');

  // 格式化數字 (加逗號)
  const formatNumber = (num) => {
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(num);
  };

  // 格式化數字 (小數點後兩位)
  const formatDecimal = (num) => {
    return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num);
  };

  // 輔助：計算該等級升級所需的經驗值 (Total(Lv+1) - Total(Lv))
  const getExpRequiredForLevel = (lv) => {
    if (lv >= MAX_LEVEL) return 0; // 滿等無需經驗
    const currentBase = EXP_TABLE[lv];
    const nextBase = EXP_TABLE[lv + 1];
    return nextBase - currentBase;
  };

  // 核心：計算當前狀態的絕對累積經驗值
  const calculateAbsoluteExp = (lv, pct) => {
    if (lv > MAX_LEVEL) lv = MAX_LEVEL;
    if (lv < 1) lv = 1;

    // 基礎累積經驗值 (到達該等級起點所需的經驗)
    const baseExp = EXP_TABLE[lv];

    // 當前等級已獲得的百分比經驗
    let progressExp = 0;
    if (lv < MAX_LEVEL) {
      const expToNext = getExpRequiredForLevel(lv);
      progressExp = expToNext * (pct / 100);
    }

    return baseExp + progressExp;
  };

  // 轉換時間顯示 (分鐘 -> 天 時 分)
  const formatDuration = (totalMinutes) => {
    if (!isFinite(totalMinutes)) return "無法計算";
    const days = Math.floor(totalMinutes / (24 * 60));
    const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
    const minutes = Math.floor(totalMinutes % 60);

    let str = "";
    if (days > 0) str += `${days}天 `;
    if (hours > 0) str += `${hours}小時 `;
    str += `${minutes}分鐘`;
    return str;
  };

  useEffect(() => {
    calculateEfficiency();
  }, [startTime, endTime, startLv, startPct, endLv, endPct]);

  const calculateEfficiency = () => {
    setError('');
    const start = new Date(startTime);
    const end = new Date(endTime);
    const timeDiffMs = end - start;
    const timeDiffMinutes = timeDiffMs / (1000 * 60);
    const timeDiffHours = timeDiffMinutes / 60;

    if (timeDiffMinutes <= 0) {
      setError('結束時間必須晚於開始時間');
      setResults(null);
      return;
    }

    if (startLv > endLv || (startLv === endLv && parseFloat(startPct) > parseFloat(endPct))) {
      // 簡單防呆：如果等級相同且%數倒退，或等級倒退
      // 注意：這裡只做簡單檢查，實際上如果跨多級需要更嚴謹的判斷
      setError('結束等級/經驗必須高於開始等級');
      setResults(null);
      return;
    }

    // 1. 計算獲得總經驗
    const startAbsExp = calculateAbsoluteExp(parseInt(startLv), parseFloat(startPct || 0));
    const endAbsExp = calculateAbsoluteExp(parseInt(endLv), parseFloat(endPct || 0));
    const gainedExp = endAbsExp - startAbsExp;

    if (gainedExp < 0) {
        setError('經驗值計算錯誤（可能輸入了較低的結束狀態）');
        setResults(null);
        return;
    }

    // 2. 計算時薪 (EXP/Hr)
    const expPerHour = gainedExp / timeDiffHours;

    // 3. 計算距離滿等的剩餘需求
    const maxExp = EXP_TABLE[MAX_LEVEL];
    const remainingExp = maxExp - endAbsExp;
    
    // 4. 計算剩餘時間
    let timeToMaxMinutes = 0;
    if (expPerHour > 0) {
      timeToMaxMinutes = (remainingExp / expPerHour) * 60;
    }

    setResults({
      durationMinutes: timeDiffMinutes,
      gainedExp: gainedExp,
      expPerHour: expPerHour,
      remainingExp: remainingExp,
      timeToMaxMinutes: timeToMaxMinutes,
      currentProgressPct: (endAbsExp / maxExp) * 100
    });
  };

  // UI Components
  const LevelInput = ({ label, lv, setLv, pct, setPct }) => (
    <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
      <h3 className="text-slate-300 text-sm font-semibold mb-3 flex items-center gap-2">
        {label === "Start" ? <RotateCcw size={16} /> : <Target size={16} />}
        {label === "Start" ? "開始狀態" : "結束狀態"}
      </h3>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="text-xs text-slate-400 block mb-1">等級 (Lv)</label>
          <select 
            value={lv} 
            onChange={(e) => setLv(Number(e.target.value))}
            className="w-full bg-slate-900 border border-slate-600 text-white rounded p-2 focus:ring-2 focus:ring-blue-500 outline-none"
          >
            {Array.from({ length: MAX_LEVEL }, (_, i) => i + 1).map(l => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs text-slate-400 block mb-1">經驗值 (%)</label>
          <div className="relative">
            <input 
              type="number" 
              min="0" 
              max="99.99" 
              step="0.01"
              value={pct}
              onChange={(e) => setPct(e.target.value)}
              className="w-full bg-slate-900 border border-slate-600 text-white rounded p-2 focus:ring-2 focus:ring-blue-500 outline-none pr-8"
            />
            <span className="absolute right-3 top-2 text-slate-500">%</span>
          </div>
        </div>
      </div>
      <div className="mt-2 text-xs text-slate-500">
        升級需求: {formatNumber(getExpRequiredForLevel(lv))} EXP
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 font-sans selection:bg-blue-500 selection:text-white">
      <div className="max-w-md mx-auto space-y-6">
        
        {/* Header */}
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent flex items-center justify-center gap-2">
            <Calculator className="text-blue-400" />
            練功效率計算機
          </h1>
          <p className="text-slate-500 text-sm">支援 Lv1 - Lv80 跨等級經驗計算</p>
        </div>

        {/* Input Section */}
        <div className="space-y-4">
          
          {/* Time Inputs */}
          <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 shadow-sm">
            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="text-xs text-slate-400 flex items-center gap-1 mb-1">
                  <Clock size={12} /> 開始時間
                </label>
                <input 
                  type="datetime-local" 
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-sm text-white focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 flex items-center gap-1 mb-1">
                  <Clock size={12} /> 結束時間
                </label>
                <input 
                  type="datetime-local" 
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-sm text-white focus:border-blue-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Level Inputs */}
          <div className="grid grid-cols-1 gap-3">
            <LevelInput label="Start" lv={startLv} setLv={setStartLv} pct={startPct} setPct={setStartPct} />
            <LevelInput label="End" lv={endLv} setLv={setEndLv} pct={endPct} setPct={setEndPct} />
          </div>

        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg text-sm text-center">
            {error}
          </div>
        )}

        {/* Results Section */}
        {results && !error && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
            
            {/* Main Efficiency Card */}
            <div className="bg-gradient-to-br from-blue-900/50 to-slate-900 border border-blue-500/30 p-6 rounded-xl shadow-lg relative overflow-hidden">
              <div className="absolute top-0 right-0 p-3 opacity-10">
                <TrendingUp size={100} />
              </div>
              
              <div className="relative z-10">
                <h3 className="text-blue-300 text-sm font-medium mb-1">平均效率 (Experience Per Hour)</h3>
                <div className="text-4xl font-bold text-white tracking-tight">
                  {formatDecimal(results.expPerHour / 10000)} 
                  <span className="text-lg text-blue-400 ml-1">萬 / 小時</span>
                </div>
                <div className="text-slate-400 text-xs mt-2">
                  測試時長: {formatDecimal(results.durationMinutes)} 分鐘 | 共獲得: {formatNumber(results.gainedExp)} EXP
                </div>
              </div>
            </div>

            {/* Time to Max Card */}
            <div className="bg-slate-800 border border-slate-700 p-5 rounded-xl shadow-sm">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-slate-300 text-sm font-medium flex items-center gap-2">
                    <Target size={16} className="text-emerald-400" />
                    距離滿等 (Lv80)
                  </h3>
                </div>
                <div className="text-emerald-400 text-xs bg-emerald-400/10 px-2 py-1 rounded-full">
                  總進度 {formatDecimal(results.currentProgressPct)}%
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm border-b border-slate-700 pb-2">
                  <span className="text-slate-400">剩餘經驗需求</span>
                  <span className="text-white font-mono">{formatNumber(results.remainingExp)}</span>
                </div>
                
                <div className="pt-1">
                  <span className="text-slate-400 text-xs block mb-1">預計達成時間</span>
                  <div className="text-2xl font-semibold text-white">
                    {results.remainingExp <= 0 ? (
                      <span className="text-emerald-400">已達成!</span>
                    ) : (
                      formatDuration(results.timeToMaxMinutes)
                    )}
                  </div>
                  {results.remainingExp > 0 && (
                     <p className="text-xs text-slate-500 mt-1">
                       保持目前效率 ({formatDecimal(results.expPerHour / 10000)}萬/hr)
                     </p>
                  )}
                </div>
              </div>
            </div>
            
            {/* Visual Progress Bar */}
            <div className="bg-slate-900 rounded-full h-2 w-full overflow-hidden">
                <div 
                    className="h-full bg-gradient-to-r from-blue-600 to-emerald-400 transition-all duration-1000"
                    style={{ width: `${Math.min(results.currentProgressPct, 100)}%` }}
                />
            </div>

          </div>
        )}
      </div>
    </div>
  );
};

export default App;