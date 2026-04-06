import React, { useState, useMemo } from 'react';

function App() {
  const [gameState, setGameState] = useState('LOGIN'); // LOGIN, LOADING, PLAYING, SUBMITTING, RESULT
  const [userId, setUserId] = useState('');
  const [questions, setQuestions] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const GAS_URL = import.meta.env.VITE_GOOGLE_APP_SCRIPT_URL;
  const PASS_THRESHOLD = parseInt(import.meta.env.VITE_PASS_THRESHOLD || '3', 10);
  const QUESTION_COUNT = parseInt(import.meta.env.VITE_QUESTION_COUNT || '5', 10);

  // Pre-generate boss images seed
  const bossSeeds = useMemo(() => {
    return Array.from({ length: Math.max(100, QUESTION_COUNT) }).map(() => Math.random().toString(36).substring(7));
  }, []);

  const startGame = async () => {
    if (!userId.trim()) {
      setErrorMsg('請輸入 ID !');
      return;
    }
    
    // 如果使用者沒有替換真的網址，會有一個 placeholder
    if (!GAS_URL || GAS_URL.includes('請在這裡填上您的網頁應用程式_URL')) {
      setErrorMsg('尚未設定 VITE_GOOGLE_APP_SCRIPT_URL !');
      return;
    }
    
    setErrorMsg('');
    setGameState('LOADING');

    try {
      const response = await fetch(`${GAS_URL}?action=getQuestions&count=${QUESTION_COUNT}`);
      const data = await response.json();
      
      if (data.success && data.data.length > 0) {
        setQuestions(data.data);
        setCurrentQuestionIndex(0);
        setAnswers([]);
        setGameState('PLAYING');
      } else {
        throw new Error('無法取得題目，請確認 Google Sheet 是否有資料');
      }
    } catch (err) {
      setErrorMsg('讀取失敗: ' + err.message);
      setGameState('LOGIN');
    }
  };

  const handleAnswer = (optionKey) => {
    const currentQ = questions[currentQuestionIndex];
    const newAnswers = [...answers, { id: currentQ.id, answer: optionKey }];
    setAnswers(newAnswers);

    if (currentQuestionIndex + 1 < questions.length) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else {
      submitGame(newAnswers);
    }
  };

  const submitGame = async (finalAnswers) => {
    setGameState('SUBMITTING');
    try {
      const response = await fetch(GAS_URL, {
        method: 'POST',
        // using text/plain to avoid CORS preflight options
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify({
          action: 'submitScore',
          id: userId,
          answers: finalAnswers,
          passThreshold: PASS_THRESHOLD
        }),
      });
      const data = await response.json();
      if (data.success) {
        setResult(data.data);
        setGameState('RESULT');
      } else {
        throw new Error(data.error || '傳送失敗');
      }
    } catch (err) {
      setResult({ error: err.message });
      setGameState('RESULT');
    }
  };

  const resetGame = () => {
    setUserId('');
    setQuestions([]);
    setAnswers([]);
    setResult(null);
    setGameState('LOGIN');
  };

  return (
    <div className="pixel-box">
      {gameState === 'LOGIN' && (
        <div>
          <h1 className="pixel-title">8-BIT QUIZ</h1>
          
          <div className="boss-container">
            <img src={`https://api.dicebear.com/9.x/pixel-art/svg?seed=hero`} alt="Hero" className="boss-image" />
          </div>
          
          <div style={{ textAlign: 'center', marginBottom: '20px' }}>
            請輸入您的玩家 ID 來開始吧！<br/> (輸入的 ID 將作為您的存檔紀錄)
          </div>
          
          {errorMsg && <div style={{ color: 'var(--primary)', marginBottom: '10px', textAlign: 'center' }}>{errorMsg}</div>}
          
          <input 
            className="pixel-input" 
            placeholder="PLAYER ID..." 
            value={userId} 
            onChange={e => setUserId(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && startGame()}
          />
          <button className="pixel-btn primary" onClick={startGame}>START ADVENTURE</button>
        </div>
      )}

      {gameState === 'LOADING' && (
        <div className="loading">
          <h1 className="pixel-title">LOADING...</h1>
          <p>正在載入關卡素材...</p>
        </div>
      )}

      {gameState === 'PLAYING' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span>PLAYER: {userId}</span>
            <span>STAGE: {currentQuestionIndex + 1} / {questions.length}</span>
          </div>

          <div className="boss-container">
            <img 
              src={`https://api.dicebear.com/9.x/pixel-art/svg?seed=${bossSeeds[currentQuestionIndex]}`} 
              alt="Boss" 
              className="boss-image" 
            />
          </div>

          <div style={{ backgroundColor: '#000', padding: '15px', border: '2px solid var(--border-color)', marginBottom: '20px' }}>
            <p style={{ margin: 0, fontSize: '1.2rem', lineHeight: '1.5' }}>
              {questions[currentQuestionIndex].question}
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            {['A', 'B', 'C', 'D'].map(opt => (
              questions[currentQuestionIndex].options[opt] && (
                <button 
                  key={opt} 
                  className="pixel-btn" 
                  onClick={() => handleAnswer(opt)}
                >
                  {opt}. {questions[currentQuestionIndex].options[opt]}
                </button>
              )
            ))}
          </div>
        </div>
      )}

      {gameState === 'SUBMITTING' && (
        <div className="loading">
          <h1 className="pixel-title">SUBMITTING...</h1>
          <p>正在結算戰鬥成績...</p>
        </div>
      )}

      {gameState === 'RESULT' && (
        <div style={{ textAlign: 'center' }}>
          {result?.error ? (
            <div>
              <h1 className="pixel-title" style={{ color: 'var(--primary)' }}>ERROR</h1>
              <p>{result.error}</p>
            </div>
          ) : (
            <div>
              <h1 className="pixel-title" style={{ color: result.passed ? 'var(--secondary)' : 'var(--primary)' }}>
                {result.passed ? 'STAGE CLEAR!' : 'GAME OVER'}
              </h1>
              
              <div className="boss-container">
                <img 
                  src={`https://api.dicebear.com/9.x/pixel-art/svg?seed=${result.passed ? 'win' : 'lose'}`} 
                  alt="Result" 
                  className="boss-image" 
                />
              </div>

              <div style={{ fontSize: '1.5rem', marginBottom: '20px' }}>
                過關斬將數: <strong style={{ color: 'var(--secondary)' }}>{result.score}</strong> / {questions.length}
              </div>
              <div style={{ marginBottom: '20px' }}>
                過關門檻: {PASS_THRESHOLD} 題
              </div>
            </div>
          )}

          <button className="pixel-btn primary" onClick={resetGame}>PLAY AGAIN</button>
        </div>
      )}
    </div>
  );
}

export default App;
