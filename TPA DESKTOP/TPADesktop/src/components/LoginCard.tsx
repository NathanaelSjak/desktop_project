import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { invoke } from '@tauri-apps/api';
import SRExamLogo from '../assets/SRExam.png';

interface UserWeb {
  role: string;
}

export function LoginCard() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleLogin = () => {
    invoke<UserWeb>('login', { username: username, password: password })
      .then((user) => {
        if (user.role === 'Student') {
          navigate('/student/home', { replace: true });
        } else {
          navigate('/', { replace: true });
        }
      })
      .catch((error) => {
        console.error('Login failed:', error);
        setError('Login failed. Please check your username and password.');
      });
  };

  return (
    <div className="flex justify-center items-center h-screen">
      <div className="max-w-md bg-purple-300 rounded-lg overflow-hidden shadow-lg p-6">
        <div className="flex justify-center mb-4">
          <img src={SRExamLogo} alt="SR Exam" className="w-11 h-11 mr-5" />
        </div>
        <h2 className="text-2xl font-semibold mb-4">Login</h2>
        {error && <p className="text-red-500 mb-4">{error}</p>}
        <div className="mb-4">
          <label htmlFor="username" className="block text-gray-700 font-bold mb-2">Username</label>
          <input
            type="text"
            id="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Enter your username"
            className="border border-gray-300 rounded-lg px-3 py-2 w-full focus:outline-none focus:border-blue-500"
          />
        </div>
        <div className="mb-4">
          <label htmlFor="password" className="block text-gray-700 font-bold mb-2">Password</label>
          <input
            type="password"
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="border border-gray-300 rounded-lg px-3 py-2 w-full focus:outline-none focus:border-blue-500"
          />
        </div>
        <button
          onClick={handleLogin}
          className="bg-blue-500 text-white py-2 px-4 rounded-lg hover:bg-blue-600 focus:outline-none focus:bg-blue-600"
        >
          Login
        </button>
      </div>
    </div>
  );
}
