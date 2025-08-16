import React, { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import SRExamLogo from '../assets/SRExam.png';
import pfp from '../assets/pfp.png';
import { invoke } from '@tauri-apps/api';

export function NavBarComponent() {
    const [user, setUser] = useState<User | null>(null);
    const [greeting, setGreeting] = useState("You are not logged in");
    const [dropdownOpen, setDropdownOpen] = useState(false);

    useEffect(() => {
      invoke('get_current_user').then((user: unknown) => {
        setUser(user as User);
      });
    }, []);

    useEffect(() => {
      if (user) {
        setGreeting(user.role === 'student' ? `${user.nim} - ${user.name}` : `${user.initial} - ${user.name}`);
      }
    }, [user]);

    function logOut() {
      invoke('logout').then(() => {
        setUser(null);
      });
    }

    const toggleDropdown = () => {
      setDropdownOpen(!dropdownOpen);
    };

    return (
      <nav className="flex items-center justify-between w-full px-4 py-4 bg-purple-400 text-white">
        {/* Logo */}
        <div className="flex items-center">
          <img src={SRExamLogo} alt="SR Exam" className="w-8 h-8 mr-2" />
          <RouterLink to="/" className="text-xl font-bold text-purple-900">
            Home
          </RouterLink>
        </div>

        {/* Navigation Links */}
        <div className="flex items-center">
          <div className="relative inline-block">
            <button onClick={toggleDropdown} className="bg-purple-400 text-white px-4 py-2">
              Menu
            </button>
            {dropdownOpen && (
              <div className="absolute bg-purple-300 shadow-lg">
                <RouterLink to="/usermanagement" className="block px-4 py-2 text-black hover:bg-gray-200">
                  User Management
                </RouterLink>
                <RouterLink to="/subjectmanagement" className="block px-4 py-2 text-black hover:bg-gray-200">
                  Subject Management
                </RouterLink>
                <RouterLink to="/allocatestudents" className="block px-4 py-2 text-black hover:bg-gray-200">
                  Allocate Students
                </RouterLink>
                <RouterLink to="/allocateassistants" className="block px-4 py-2 text-black hover:bg-gray-200">
                  Allocate Assistant
                </RouterLink>
                <RouterLink to="/viewschedule" className="block px-4 py-2 text-black hover:bg-gray-200">
                  View Schedule
                </RouterLink>
                <RouterLink to="/assistantschedule" className="block px-4 py-2 text-black hover:bg-gray-200">
                  Assistant Schedule
                </RouterLink>
                <RouterLink to="/studentschedule" className="block px-4 py-2 text-black hover:bg-gray-200">
                  Student Schedule
                </RouterLink>
                <RouterLink to="/roommanagement" className="block px-4 py-2 text-black hover:bg-gray-200">
                  Room Management
                </RouterLink>
                <RouterLink to="/reporttransaction" className="block px-4 py-2 text-black hover:bg-gray-200">
                  Report Management
                </RouterLink>
              </div>
            )}
          </div>
          {user && (
            <div className="flex items-center ml-4">
              <p>{greeting}</p>
              <RouterLink to="/profile" className="ml-2">
                <img src={pfp} alt="pfp" className="w-8 h-8" />
              </RouterLink>
            </div>
          )}
          {!user && (
            <RouterLink to="/auth/login" className="ml-4">
              <button className="px-4 py-2 rounded-md bg-purple-900 text-white">Login</button>
            </RouterLink>
          )}
          {user && (
            <button onClick={logOut} className="px-4 py-2 ml-4 rounded-md bg-purple-900 text-white">Logout</button>
          )}
        </div>
      </nav>
    );
}

