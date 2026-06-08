import React, { useState, useEffect } from 'react';
import { Calendar, MapPin, Ticket, LogOut, User, X, QrCode } from 'lucide-react';
import Auth from './Auth';
import './App.css';

const API_URL = 'http://localhost:5000/api';

function App() {
  const [user, setUser] = useState(null);
  const [events, setEvents] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [seats, setSeats] = useState([]);
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // Нові стани для квитків
  const [myTickets, setMyTickets] = useState([]);
  const [isTicketsOpen, setIsTicketsOpen] = useState(false);

  // Перевірка авторизації
  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }
  }, []);

  useEffect(() => {
    if (user) {
  // Завантаження подій
      fetch(`${API_URL}/events`)
        .then(res => res.json())
        .then(data => setEvents(data))
        .catch(err => console.error("Помилка завантаження подій:", err));
  // Завантаження кількості квитків
      fetch(`${API_URL}/users/${user.id}/tickets`)
        .then(res => res.json())
        .then(data => setMyTickets(data))
        .catch(err => console.error("Помилка завантаження кількості квитків:", err));
    }
  }, [user]);

  // Завантаження місць
  useEffect(() => {
    if (selectedEvent) {
      fetch(`${API_URL}/events/${selectedEvent.id}/seats`)
        .then(res => res.json())
        .then(data => {
          setSeats(data);
          setSelectedSeat(null);
          setMessage('');
        });
    }
  }, [selectedEvent]);

  // ФУНКЦІЯ ДЛЯ ЗАВАНТАЖЕННЯ КВИТКІВ КОРИСТУВАЧА
  const fetchMyTickets = () => {
    if (!user) return;
    fetch(`${API_URL}/users/${user.id}/tickets`)
      .then(res => res.json())
      .then(data => {
        setMyTickets(data);
        setIsTicketsOpen(true); // відкриваємо вікно з квитками
      })
      .catch(err => console.error("Помилка завантаження квитків:", err));
  };

  // Купівля квитка
  const handleBooking = async () => {
    if (!selectedSeat || !user) return;
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/booking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, seatId: selectedSeat.id })
      });
      const data = await response.json();
      
      if (data.success) {
        setMessage(`🎉 Успіх! Ваш код квитка: ${data.ticket.qr_code}`);
        setSeats(seats.map(s => s.id === selectedSeat.id ? { ...s, status: 'sold' } : s));
        setSelectedSeat(null);
        // Одразу оновлюємо список квитків у бекграунді, якщо користувач захоче їх глянути
        fetch(`${API_URL}/users/${user.id}/tickets`)
          .then(res => res.json())
          .then(data => setMyTickets(data));
      } else {
        setMessage(`❌ Помилка: ${data.error}`);
      }
    } catch (err) {
      setMessage('❌ Помилка з\'єднання з сервером');
    }
    setLoading(false);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setSelectedEvent(null);
    setIsTicketsOpen(false);
  };

  if (!user) {
    return <Auth onAuthSuccess={(userData) => setUser(userData)} />;
  }

  return (
    <div>
      {/* ШАПКА ПРОФІЛЮ */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 40px', background: '#fff', borderBottom: '1px solid #e2e8f0' }}>
        <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#2b6cb0' }}>🎫 TicketGo System</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 'bold' }}>
            <User size={18}/> {user.name}
          </span>
          
          {/* НОВА КНОПКА "МОЇ КВИТКИ" */}
          <button 
            onClick={fetchMyTickets}
            style={{ display: 'flex', alignItems: 'center', gap: '5px', background: '#ebf8ff', color: '#2b6cb0', border: '1px solid #bee3f8', padding: '8px 14px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
          >
            <Ticket size={16}/> Мої квитки ({myTickets.length || 0})
          </button>

          <button 
            onClick={handleLogout}
            style={{ display: 'flex', alignItems: 'center', gap: '5px', background: '#fed7d7', color: '#9b2c2c', border: 'none', padding: '8px 12px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
          >
            <LogOut size={16}/> Вийти
          </button>
        </div>
      </div>

      {/* ГОЛОВНИЙ КОНТЕНТ */}
      <div className="app-container">
        <div className="events-column">
          <h2>Доступні події</h2>
          {events.map(event => (
            <div 
              key={event.id} 
              onClick={() => setSelectedEvent(event)}
              className={`event-card ${selectedEvent?.id === event.id ? 'selected' : ''}`}
            >
              <h3>{event.title}</h3>
              <p>{event.description}</p>
              <div className="event-details">
                <span><Calendar size={16}/> {new Date(event.date_time).toLocaleString()}</span>
                <span><MapPin size={16}/> {event.location}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="booking-column">
          {selectedEvent ? (
            <div>
              <h2>{selectedEvent.title}</h2>
              <div className="screen">СЦЕНА / ЕКРАН</div>
              
              <div className="seats-grid">
                {seats.map(seat => {
                  const isSold = seat.status === 'sold';
                  const isSelected = selectedSeat?.id === seat.id;
                  return (
                    <button
                      key={seat.id}
                      disabled={isSold}
                      onClick={() => setSelectedSeat(seat)}
                      className={`seat-button ${isSelected ? 'selected' : ''}`}
                    >
                      {seat.seat_number}
                      <span className="seat-price">{seat.price} грн</span>
                    </button>
                  );
                })}
              </div>

              {selectedSeat && (
                <div className="checkout-panel">
                  <p>Обрано місце: <strong>{selectedSeat.seat_number}</strong></p>
                  <p>Ціна: <strong>{selectedSeat.price} грн</strong></p>
                  <button onClick={handleBooking} disabled={loading} className="checkout-button">
                    <Ticket size={18}/> {loading ? 'Обробка...' : 'Придбати квиток'}
                  </button>
                </div>
              )}

              {message && (
                <div className={`status-message ${message.includes('❌') ? 'error' : 'success'}`}>
                  {message}
                </div>
              )}
            </div>
          ) : (
            <p className="no-selection-text">Оберіть подію зліва, щоб переглянути доступні місця.</p>
          )}
        </div>
      </div>

      {/* МОДАЛЬНЕ ВІКНО КВИТКІВ */}
      {isTicketsOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ background: '#fff', padding: '30px', borderRadius: '12px', width: '90%', maxWidth: '600px', maxHeight: '80vh', overflowY: 'auto', position: 'relative' }}>
            
            <button 
              onClick={() => setIsTicketsOpen(false)}
              style={{ position: 'absolute', top: '15px', right: '15px', background: 'none', border: 'none', cursor: 'pointer', color: '#718096' }}
            >
              <X size={24}/>
            </button>

            <h2 style={{ marginBottom: '20px', borderBottom: '2px solid #e2e8f0', paddingBottom: '10px' }}>🎟️ Мої придбані квитки</h2>

            {myTickets.length === 0 ? (
              <p style={{ textAlign: 'center', color: '#718096', padding: '30px 0' }}>Ви ще не придбали жодного квитка.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                {myTickets.map(ticket => (
                  <div 
                    key={ticket.ticket_id}
                    style={{ border: '1px dashed #cbd5e0', borderRadius: '8px', padding: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fffdf5' }}
                  >
                    <div>
                      <h3 style={{ margin: '0 0 5px 0', color: '#2c5282', fontSize: '1.1rem' }}>{ticket.event_title}</h3>
                      <p style={{ margin: '0 0 5px 0', fontSize: '13px', color: '#4a5568', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <Calendar size={14}/> {new Date(ticket.event_date).toLocaleString()}
                      </p>
                      <p style={{ margin: '0 0 5px 0', fontSize: '13px', color: '#718096' }}>
                        📍 {ticket.event_location}
                      </p>
                      <p style={{ margin: '10px 0 0 0', fontSize: '14px', fontWeight: 'bold' }}>
                        Місце: <span style={{ color: '#38a169' }}>{ticket.seat_number}</span> | Ціна: {ticket.price} грн
                      </p>
                    </div>
                    
                    {/* Фейковий блок QR-коду */}
                    <div style={{ textAlign: 'center', borderLeft: '1px solid #e2e8f0', paddingLeft: '15px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <QrCode size={50} color="#2d3748" />
                      <span style={{ fontSize: '10px', fontFamily: 'monospace', marginTop: '5px', color: '#718096', background: '#edf2f7', padding: '2px 4px', borderRadius: '4px' }}>
                        {ticket.qr_code}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
