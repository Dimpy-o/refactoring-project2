import React, { useState } from 'react';
import './App.css'; // використовуємо загальні стилі

const API_URL = 'http://localhost:5000/api/auth';

function Auth({ onAuthSuccess }) {
  const [isLogin, setIsLogin] = useState(true); // або логін, або реєстрація
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const endpoint = isLogin ? '/login' : '/register';
    const bodyData = isLogin ? { email, password } : { name, email, password };

    try {
      const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyData),
      });

      const data = await response.json();

      if (data.success) {
        // Зберігаємо токен та дані користувача в браузері (localStorage)
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        onAuthSuccess(data.user); // Передаємо дані користувача в головний компонент App
      } else {
        setError(data.error || 'Щось пішло не так');
      }
    } catch (err) {
      setError('Помилка з\'єднання з сервером');
    }
    setLoading(false);
  };

  return (
    <div style={{ maxWidth: '400px', margin: '100px auto', padding: '30px', background: '#fff', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0' }}>
      <h2 style={{ textAlign: 'center', marginBottom: '20px' }}>{isLogin ? '🔑 Вхід у профіль' : '📝 Реєстрація'}</h2>
      
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
        {!isLogin && (
          <input 
            type="text" placeholder="Ваше ім'я" value={name} 
            onChange={(e) => setName(e.target.value)} required 
            style={{ padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e0' }}
          />
        )}
        <input 
          type="email" placeholder="Email" value={email} 
          onChange={(e) => setEmail(e.target.value)} required 
          style={{ padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e0' }}
        />
        <input 
          type="password" placeholder="Пароль" value={password} 
          onChange={(e) => setPassword(e.target.value)} required 
          style={{ padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e0' }}
        />
        
        {error && <p style={{ color: 'red', fontSize: '14px', margin: 0 }}>❌ {error}</p>}
        
        <button type="submit" disabled={loading} className="checkout-button">
          {loading ? 'Обробка...' : isLogin ? 'Увійти' : 'Зареєструватися'}
        </button>
      </form>

      <p style={{ textAlign: 'center', marginTop: '15px', fontSize: '14px', color: '#718096' }}>
        {isLogin ? 'Ще немає акаунту? ' : 'Вже є акаунт? '}
        <span 
          onClick={() => { setIsLogin(!isLogin); setError(''); }} 
          style={{ color: '#3182ce', cursor: 'pointer', fontWeight: 'bold' }}
        >
          {isLogin ? 'Зареєструватися' : 'Увійти'}
        </span>
      </p>
    </div>
  );
}

export default Auth;
