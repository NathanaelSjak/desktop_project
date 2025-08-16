import { NavBarComponent } from "../components/NavBarComponent";
import React, { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/tauri';
import { useNavigate } from 'react-router-dom';
import SRExamLogo from '../assets/SRExam.png';

export default function ProfilePage() {
    const [user, setUser] = useState<User | null>(null);
    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmNewPassword, setConfirmNewPassword] = useState('');
    const [isOldPasswordCorrect, setIsOldPasswordCorrect] = useState<boolean | null>(null);
    const navigate = useNavigate();

    useEffect(() => {
        const fetchUser = async () => {
            try {
                const response: User = await invoke('get_current_user');
                setUser(response);
            } catch (error) {
                console.error('Failed to fetch user:', error);
            }
        };

        fetchUser();
    }, []);

    const checkOldPassword = async () => {
        if (!user?.nim) return;
        try {
            const isCorrect: boolean = await invoke('check_change_password', {
                nim: user.nim,
                oldPassword: oldPassword
            });
            setIsOldPasswordCorrect(isCorrect);
        } catch (error) {
            alert(`Failed to check old password: ${error}`);
        }
    };

    const handleChangePassword = async () => {
        if (!oldPassword || !newPassword || !confirmNewPassword) {
            alert('All fields must be filled out');
            return;
        }

        if (isOldPasswordCorrect === false) {
            alert('Old password is incorrect');
            return;
        }

        if (newPassword !== confirmNewPassword) {
            alert('New password and confirm new password do not match');
            return;
        }

        if (oldPassword === newPassword) {
            alert('New password must be different from the old password');
            return;
        }

        try {
            const success = await invoke('change_password', {
                nimCode: user?.nim,
                oldPassword: oldPassword,
                newPassword: newPassword,
                confirmNewPassword: confirmNewPassword
            });

            if (success) {
                alert('Password changed successfully');
                setOldPassword('');
                setNewPassword('');
                setConfirmNewPassword('');
            } else {
                alert('Failed to change password');
            }
        } catch (error) {
            alert(`Failed to change password: ${error}`);
        }
    };

    const handleLogout = async () => {
        try {
            const success = await invoke('logout');
            if (success) {
                navigate('/auth/login', { replace: true });
            } else {
                alert('Failed to logout');
            }
        } catch (error) {
            alert(`Failed to logout: ${error}`);
        }
    };

    return (
        <div className="bg-purple-950 w-screen h-screen flex flex-col items-center">
            <NavBarComponent />
            <div className="max-w-md bg-purple-300 rounded-lg overflow-hidden shadow-lg p-6 mt-10">
                <div className="flex items-center mb-4">
                    <img src={SRExamLogo} alt="SR Exam" className="w-11 h-11 mr-5" />
                    <h1 className="text-2xl font-semibold">Profile Page</h1>
                </div>
                {user && (
                    <div className="user-info mb-4">
                        <p><strong>NIM:</strong> {user.nim}</p>
                        <p><strong>Name:</strong> {user.name}</p>
                        <p><strong>Role:</strong> {user.role}</p>
                        <p><strong>Initial:</strong> {user.initial}</p>
                        <p><strong>BN Number:</strong> {user.bn_number}</p>
                        <p><strong>Major:</strong> {user.major}</p>
                    </div>
                )}

                <h2 className="text-xl font-semibold mb-4">Change Password</h2>
                <div className="change-password-section">
                    <div className="mb-4">
                        <label className="block text-gray-700 font-bold mb-2">
                            Old Password:
                            <input
                                type="password"
                                value={oldPassword}
                                onChange={(e) => setOldPassword(e.target.value)}
                                onBlur={checkOldPassword}
                                placeholder="Enter your old password"
                                className="border border-gray-300 rounded-lg px-3 py-2 w-full focus:outline-none focus:border-blue-500"
                            />
                        </label>
                    </div>
                    {isOldPasswordCorrect !== null && (
                        <p className={isOldPasswordCorrect ? 'text-green-500' : 'text-red-500'}>
                            {isOldPasswordCorrect ? 'Old password is correct' : 'Old password is incorrect'}
                        </p>
                    )}
                    <div className="mb-4">
                        <label className="block text-gray-700 font-bold mb-2">
                            New Password:
                            <input
                                type="password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder="Enter your new password"
                                className="border border-gray-300 rounded-lg px-3 py-2 w-full focus:outline-none focus:border-blue-500"
                            />
                        </label>
                    </div>
                    <div className="mb-4">
                        <label className="block text-gray-700 font-bold mb-2">
                            Confirm New Password:
                            <input
                                type="password"
                                value={confirmNewPassword}
                                onChange={(e) => setConfirmNewPassword(e.target.value)}
                                placeholder="Confirm your new password"
                                className="border border-gray-300 rounded-lg px-3 py-2 w-full focus:outline-none focus:border-blue-500"
                            />
                        </label>
                    </div>
                    <button
                        onClick={handleChangePassword}
                        className="bg-blue-500 text-white py-2 px-4 rounded-lg hover:bg-blue-600 focus:outline-none focus:bg-blue-600"
                    >
                        Change Password
                    </button>
                    <button
                        onClick={handleLogout}
                        className="bg-red-500 text-white py-2 px-4 rounded-lg hover:bg-red-600 focus:outline-none focus:bg-red-600 mt-4"
                    >
                        Logout
                    </button>
                </div>
            </div>
        </div>
    );
}
